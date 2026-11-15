import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Drizzle from '@alchemy.run/drizzle/Cloudflare';
import { validateRosterName } from '@dawn.academy/compromise/PollInput';
import { stampRules, type SlotRule, type SlotRuleInput } from '@dawn.academy/compromise/SlotRules';
import * as Alchemy from 'alchemy';
import type { RuntimeContext } from 'alchemy/RuntimeContext';
import { asc, eq } from 'drizzle-orm';
import * as Clock from 'effect/Clock';
import * as Effect from 'effect/Effect';

import { deletesAt } from './Expiry.ts';
import {
  evaluateAccess,
  type ManagedResponseLookup,
  type NewPoll,
  type PresentedCredentials,
  type ResponseLookup,
  type RosterChange,
  type StoredManagedPoll,
  type ResultsSource,
  type StoredResponse,
} from './Handlers.ts';
import { holdsPoll, type ObjectStorage, POLL_ROW_ID, settleOnWake } from './ObjectStorage.ts';
import { poll, relations, response, rosterEntry } from './schema.ts';

/** The one pending deletion of a poll: replaced by activity, cancelled with the poll. */
const EXPIRY_JOB = 'expiry';

/**
 * One object per poll, named after its code. A code nobody created reaches an empty object, which
 * answers "no such poll" and stores nothing: not a table, not a migration's bookkeeping, not a
 * timer. The tables are made when a poll is created, and deleting the poll deletes them all.
 *
 * NOTE: The class name is permanent once polls exist.
 */
export default class Poll extends Cloudflare.DurableObject<Poll>()(
  'Poll',
  Effect.gen(function* () {
    // The path is a literal, relative to the directory Alchemy runs in.
    const migrations = yield* Cloudflare.SqlMigrations('../apps/compromise-server/drizzle');
    const state = yield* Cloudflare.DurableObjectState;

    return Effect.gen(function* () {
      // No migrations here: they would make tables in the object of every code anybody tries.
      const db = yield* Drizzle.DurableObject({ relations });
      // Storage, the timer and the migrations need the state and the runtime again, after the
      // instance has been built.
      const runtime = yield* Effect.context<RuntimeContext | Cloudflare.DurableObjectState>();

      const storage: ObjectStorage = {
        query: (sql) => Effect.sync(() => state.storage.sql.raw.exec(sql).toArray()),
        deleteAll: state.storage.deleteAll().pipe(Effect.provideContext(runtime)),
      };
      /** Makes or completes the tables. Already-applied migrations are skipped. */
      const migrate = migrations.apply().pipe(Effect.provideContext(runtime), Effect.orDie);
      /** Whether a poll is stored here. Never makes a table. */
      const exists = () => holdsPoll(storage);

      /**
       * Deletes the object's storage, the timer's own bookkeeping included, then resets the instance.
       * The reset is what lets it delete that bookkeeping: Alchemy acknowledges the alarm by writing
       * to its table once this returns, and the reset means it never does. The alarm is not retried.
       * If the reset never comes, the next wake finds tables and no poll, and empties them.
       */
      const onExpire = yield* Alchemy.makeCallback(
        'expire',
        Effect.fn(function* (_payload: Record<string, never>) {
          yield* state.storage.deleteAlarm();
          yield* state.storage.deleteAll();
          yield* state.abort('The poll expired and its storage was deleted', {
            retryAlarm: false,
          });
        }),
      );

      /**
       * Activity: the poll deletes itself 180 days after `now`, in place of any earlier time. Called
       * only once the poll is known to exist, so that a code nobody created never gets a timer.
       */
      const touch = (now: number) =>
        onExpire
          .schedule(EXPIRY_JOB, { at: deletesAt(now), payload: {} })
          .pipe(Effect.provideContext(runtime), Effect.orDie);

      /** The poll row, or undefined for an object nobody created a poll in. */
      const pollRow = () =>
        Effect.gen(function* () {
          if (!(yield* exists())) return undefined;
          const rows = yield* db
            .select({
              allianceName: poll.allianceName,
              pin: poll.pin,
              closed: poll.closed,
              slotRules: poll.slotRules,
            })
            .from(poll)
            .where(eq(poll.id, POLL_ROW_ID));
          return rows[0];
        });

      /** Whether a roster entry has this identifier. */
      const hasEntry = (entryId: string) =>
        db
          .select({ id: rosterEntry.id })
          .from(rosterEntry)
          .where(eq(rosterEntry.id, entryId))
          .pipe(Effect.map((rows) => rows.length > 0));

      /** Why a response cannot be read or stored here, or null when this poll has that name. */
      const missingTarget = (entryId: string) =>
        Effect.gen(function* () {
          if ((yield* pollRow()) === undefined) return 'NoSuchPoll' as const;
          return (yield* hasEntry(entryId)) ? null : ('NoSuchName' as const);
        });

      /** The poll as the poll creator reads it, or null when no poll was created here. */
      /** The roster in order and every response without its times. */
      const readResultsSource = (found: {
        allianceName: string;
        slotRules: ReadonlyArray<SlotRule>;
      }) =>
        Effect.gen(function* () {
          const roster = yield* db
            .select({ id: rosterEntry.id, name: rosterEntry.name })
            .from(rosterEntry)
            .orderBy(asc(rosterEntry.position));
          const responses = yield* db
            .select({
              entryId: response.rosterEntryId,
              rows: response.rows,
              timeZone: response.timeZone,
            })
            .from(response);
          const source: ResultsSource = {
            allianceName: found.allianceName,
            roster,
            responses,
            slotRules: found.slotRules,
          };
          return source;
        });

      const readManaged = () =>
        Effect.gen(function* () {
          const found = yield* pollRow();
          if (found === undefined) return null;

          const roster = yield* db
            .select({ id: rosterEntry.id, name: rosterEntry.name })
            .from(rosterEntry)
            .orderBy(asc(rosterEntry.position));
          const responses = yield* db
            .select({ id: response.rosterEntryId, lastChangedAt: response.lastChangedAt })
            .from(response);
          const responded = new Set(responses.map(({ id }) => id));
          return {
            allianceName: found.allianceName,
            pin: found.pin,
            closed: found.closed,
            roster: roster.map((entry) => ({ ...entry, responded: responded.has(entry.id) })),
            responseCount: responded.size,
            slotRules: found.slotRules,
            lastChangedTimes: responses.map(({ lastChangedAt }) => lastChangedAt),
          };
        });

      /** The names of the roster except one, for the rules a name must meet. */
      const namesExcept = (entryId: string | undefined) =>
        db
          .select({ id: rosterEntry.id, name: rosterEntry.name })
          .from(rosterEntry)
          .pipe(
            Effect.map((rows) => rows.filter((row) => row.id !== entryId).map((row) => row.name)),
          );

      // An object with no poll is left empty, or emptied of what an older version left in it. A poll
      // gets the migrations made since it was stored, and, if it was stored before its timer
      // existed, a timer, 180 days from this wake.
      if ((yield* settleOnWake(storage)) === 'Poll') {
        yield* migrate;
        const pending = yield* onExpire.getStatus(EXPIRY_JOB).pipe(Effect.orDie);
        if (pending === undefined) yield* touch(yield* Clock.currentTimeMillis);
      }

      return {
        /**
         * Makes the tables, then stores the poll and its roster together, or nothing at all.
         * Resolves to false when this object already holds a poll.
         */
        create: (input: NewPoll, now: number) =>
          migrate.pipe(
            Effect.andThen(() =>
              db.transaction((tx) =>
                Effect.gen(function* () {
                  const inserted = yield* tx
                    .insert(poll)
                    .values({
                      id: POLL_ROW_ID,
                      allianceName: input.allianceName,
                      pin: input.pin,
                      managementKeyHash: input.managementKeyHash,
                      slotRules: [...input.slotRules],
                    })
                    .onConflictDoNothing()
                    .returning({ id: poll.id });
                  if (inserted.length === 0) return false;

                  // One row per statement: an object's SQLite allows only 100 bound parameters.
                  yield* Effect.forEach(
                    input.names,
                    (name, position) =>
                      tx.insert(rosterEntry).values({ id: crypto.randomUUID(), name, position }),
                    { discard: true },
                  );
                  return true;
                }),
              ),
            ),
            Effect.orDie,
            // The 180 days start at creation, even if nobody ever answers.
            Effect.tap((created) => (created ? touch(now) : Effect.void)),
          ),
        /**
         * Whether the credentials open this poll. 'missing' when no poll was ever created here, so an
         * empty object answers without storing anything.
         */
        checkAccess: (presented: PresentedCredentials, now: number) =>
          Effect.gen(function* () {
            if (!(yield* exists())) return 'missing' as const;
            const rows = yield* db
              .select({
                pin: poll.pin,
                managementKeyHash: poll.managementKeyHash,
                guard: poll.pinGuard,
              })
              .from(poll)
              .where(eq(poll.id, POLL_ROW_ID));
            const found = rows[0];
            if (found === undefined) return 'missing' as const;

            const { decision, guard } = evaluateAccess(found, presented, now);
            // Written only when a wrong PIN was counted or a lockout began.
            if (guard !== found.guard) {
              yield* db.update(poll).set({ pinGuard: guard }).where(eq(poll.id, POLL_ROW_ID));
            }
            return decision;
          }).pipe(Effect.orDie),
        /** Resolves to null when nobody created a poll under this object's name. */
        get: () =>
          readManaged().pipe(
            Effect.map((managed) => {
              if (managed === null) return null;
              // The PIN and the times of the responses are the poll creator's.
              const { pin: _pin, lastChangedTimes: _times, ...visible } = managed;
              return visible;
            }),
            Effect.orDie,
          ),
        /**
         * Everything the results are computed from, in one read: the poll's name, the roster in order
         * and every response without its times. Resolves to null when nobody created a poll here.
         */
        getResultsInput: () =>
          Effect.gen(function* () {
            const found = yield* pollRow();
            return found === undefined ? null : yield* readResultsSource(found);
          }).pipe(Effect.orDie),
        /**
         * The same for players: only while the poll is closed. An open poll answers 'Open' and no
         * response is read. The closed flag and the read are one step in this object.
         */
        getClosedResultsInput: () =>
          Effect.gen(function* () {
            const found = yield* pollRow();
            if (found === undefined) return null;
            if (!found.closed) return 'Open' as const;
            return yield* readResultsSource(found);
          }).pipe(Effect.orDie),
        /**
         * Resolves to the stored response, or to null in it while the name has none. A closed poll
         * reads no response: it answers 'Closed'.
         */
        getResponse: (entryId: string) =>
          Effect.gen(function* () {
            const missing = yield* missingTarget(entryId);
            if (missing !== null) return { _tag: missing } as const satisfies ResponseLookup;
            if ((yield* pollRow())?.closed === true) {
              return { _tag: 'Closed' } as const satisfies ResponseLookup;
            }
            const rows = yield* db
              .select({ rows: response.rows, timeZone: response.timeZone })
              .from(response)
              .where(eq(response.rosterEntryId, entryId));
            const found: StoredResponse | null = rows[0] ?? null;
            return { _tag: 'Found', response: found } as const satisfies ResponseLookup;
          }).pipe(Effect.orDie),
        /**
         * Stores the response of one roster entry. The first submission sets the first-submitted
         * time. Every submission sets the last-changed time. A closed poll stores nothing.
         */
        putResponse: (entryId: string, input: StoredResponse, now: number) =>
          db
            .transaction((tx) =>
              Effect.gen(function* () {
                const found = yield* pollRow();
                if (found === undefined) return 'NoSuchPoll' as const;
                if (!(yield* hasEntry(entryId))) return 'NoSuchName' as const;
                if (found.closed) return 'Closed' as const;
                yield* tx
                  .insert(response)
                  .values({
                    rosterEntryId: entryId,
                    rows: input.rows,
                    timeZone: input.timeZone,
                    firstSubmittedAt: now,
                    lastChangedAt: now,
                  })
                  .onConflictDoUpdate({
                    target: response.rosterEntryId,
                    set: { rows: input.rows, timeZone: input.timeZone, lastChangedAt: now },
                  });
                return 'Saved' as const;
              }),
            )
            .pipe(
              Effect.orDie,
              // Activity, and only when the response was kept: a refused one is not.
              Effect.tap((result) => (result === 'Saved' ? touch(now) : Effect.void)),
            ),

        // Management: reached only through the management gate.

        /**
         * The poll with its PIN and the date it deletes itself, or null when nobody created a poll
         * here. Opening the management link is activity, so the date is 180 days from `now`.
         */
        getManaged: (now: number) =>
          Effect.gen(function* () {
            const managed = yield* readManaged();
            if (managed === null) return null;
            yield* touch(now);
            const stored: StoredManagedPoll = { ...managed, deletesAt: deletesAt(now) };
            return stored;
          }).pipe(Effect.orDie),
        updateSettings: (settings: { allianceName: string; pin: string }) =>
          Effect.gen(function* () {
            if (!(yield* exists())) return 'NoSuchPoll' as const;
            const updated = yield* db
              .update(poll)
              .set({ allianceName: settings.allianceName, pin: settings.pin })
              .where(eq(poll.id, POLL_ROW_ID))
              .returning({ id: poll.id });
            return updated.length === 0 ? ('NoSuchPoll' as const) : ('Saved' as const);
          }).pipe(Effect.orDie),
        setClosed: (closed: boolean) =>
          Effect.gen(function* () {
            if (!(yield* exists())) return 'NoSuchPoll' as const;
            const updated = yield* db
              .update(poll)
              .set({ closed })
              .where(eq(poll.id, POLL_ROW_ID))
              .returning({ id: poll.id });
            return updated.length === 0 ? ('NoSuchPoll' as const) : ('Saved' as const);
          }).pipe(Effect.orDie),
        /**
         * Replaces the rules. Reading the stored rules, stamping and writing are one transaction, so
         * two edits cannot both stamp from the same stored list.
         */
        updateSlotRules: (rules: ReadonlyArray<SlotRuleInput>, now: number) =>
          db
            .transaction((tx) =>
              Effect.gen(function* () {
                const found = yield* pollRow();
                if (found === undefined) return 'NoSuchPoll' as const;
                const stored: ReadonlyArray<SlotRule> = stampRules(found.slotRules, rules, now);
                yield* tx
                  .update(poll)
                  .set({ slotRules: [...stored] })
                  .where(eq(poll.id, POLL_ROW_ID));
                const changed = yield* tx
                  .select({ lastChangedAt: response.lastChangedAt })
                  .from(response);
                return {
                  rules: stored,
                  lastChangedTimes: changed.map(({ lastChangedAt }) => lastChangedAt),
                };
              }),
            )
            .pipe(Effect.orDie),
        /** Adds a name at the end of the roster, if the roster rules allow it. */
        addName: (name: string) =>
          db
            .transaction((tx) =>
              Effect.gen(function* () {
                if ((yield* pollRow()) === undefined) return { _tag: 'NoSuchPoll' } as RosterChange;
                const checked = validateRosterName(yield* namesExcept(undefined), name);
                if (checked._tag === 'Invalid') {
                  return { _tag: 'Invalid', problems: checked.problems } as RosterChange;
                }
                const positions = yield* tx
                  .select({ position: rosterEntry.position })
                  .from(rosterEntry);
                const entry = {
                  id: crypto.randomUUID(),
                  name: checked.name,
                  position: Math.max(-1, ...positions.map((row) => row.position)) + 1,
                };
                yield* tx.insert(rosterEntry).values(entry);
                return {
                  _tag: 'Saved',
                  entry: { id: entry.id, name: entry.name, responded: false },
                } as RosterChange;
              }),
            )
            .pipe(Effect.orDie),
        /** Renames in place: the identifier stays, and the response with it. */
        renameName: (entryId: string, name: string) =>
          db
            .transaction((tx) =>
              Effect.gen(function* () {
                const missing = yield* missingTarget(entryId);
                if (missing !== null) return { _tag: missing } as RosterChange;
                const checked = validateRosterName(yield* namesExcept(entryId), name);
                if (checked._tag === 'Invalid') {
                  return { _tag: 'Invalid', problems: checked.problems } as RosterChange;
                }
                yield* tx
                  .update(rosterEntry)
                  .set({ name: checked.name })
                  .where(eq(rosterEntry.id, entryId));
                const responded =
                  (yield* tx
                    .select({ id: response.rosterEntryId })
                    .from(response)
                    .where(eq(response.rosterEntryId, entryId))).length > 0;
                return {
                  _tag: 'Saved',
                  entry: { id: entryId, name: checked.name, responded },
                } as RosterChange;
              }),
            )
            .pipe(Effect.orDie),
        /**
         * Removes the name and its response. The response is deleted explicitly rather than left to
         * the foreign key's cascade, so that this holds however the tables were migrated.
         */
        removeName: (entryId: string) =>
          db
            .transaction((tx) =>
              Effect.gen(function* () {
                const missing = yield* missingTarget(entryId);
                if (missing !== null) return missing;
                yield* tx.delete(response).where(eq(response.rosterEntryId, entryId));
                yield* tx.delete(rosterEntry).where(eq(rosterEntry.id, entryId));
                return 'Removed' as const;
              }),
            )
            .pipe(Effect.orDie),
        /** The response with the times it was first submitted and last changed. */
        getManagedResponse: (entryId: string) =>
          Effect.gen(function* () {
            const missing = yield* missingTarget(entryId);
            if (missing !== null) return { _tag: missing } as const satisfies ManagedResponseLookup;
            const rows = yield* db
              .select({
                rows: response.rows,
                timeZone: response.timeZone,
                firstSubmittedAt: response.firstSubmittedAt,
                lastChangedAt: response.lastChangedAt,
              })
              .from(response)
              .where(eq(response.rosterEntryId, entryId));
            return {
              _tag: 'Found',
              response: rows[0] ?? null,
            } as const satisfies ManagedResponseLookup;
          }).pipe(Effect.orDie),
        deleteResponse: (entryId: string) =>
          Effect.gen(function* () {
            const missing = yield* missingTarget(entryId);
            if (missing !== null) return missing;
            yield* db.delete(response).where(eq(response.rosterEntryId, entryId));
            return 'Deleted' as const;
          }).pipe(Effect.orDie),
        /**
         * Deletes the object's storage: the poll, the roster, the responses, the migration bookkeeping
         * and the timer's. (The name is `remove` because `delete` is reserved by the RPC proxy.)
         *
         * The object is then what a code nobody created reaches: it stores nothing and answers "no
         * such poll". This instance stays alive with no tables, which every method checks for before
         * reading one, and a poll created here again makes them again.
         */
        remove: () =>
          Effect.gen(function* () {
            if ((yield* pollRow()) === undefined) return 'NoSuchPoll' as const;
            // The timer first: `deleteAll()` does not clear a pending alarm, and one left behind
            // would wake the emptied object later. Clearing the alarm writes the platform's own
            // record of it, so it comes before `deleteAll()`, which then takes that record too.
            yield* onExpire.cancel(EXPIRY_JOB);
            yield* state.storage.deleteAlarm();
            yield* state.storage.deleteAll();
            return 'Deleted' as const;
          }).pipe(Effect.provideContext(runtime), Effect.orDie),
      };
    });
  }),
) {}
