import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Drizzle from '@alchemy.run/drizzle/Cloudflare';
import { asc, eq } from 'drizzle-orm';
import * as Effect from 'effect/Effect';

import {
  decideAccess,
  type NewPoll,
  type PresentedCredentials,
  type ResponseLookup,
  type ResultsSource,
  type StoredPoll,
  type StoredResponse,
} from './Handlers.ts';
import { poll, relations, response, rosterEntry } from './schema.ts';

const POLL_ROW_ID = 1;

/**
 * One object per poll, named after its code. A code nobody created reaches an
 * empty object, which has no poll row and so answers "no such poll".
 *
 * NOTE: The class name is permanent once polls exist.
 */
export default class Poll extends Cloudflare.DurableObject<Poll>()(
  'Poll',
  Effect.gen(function* () {
    // The path is a literal, relative to the directory Alchemy runs in.
    const migrations = yield* Cloudflare.SqlMigrations('../apps/compromise-server/drizzle');

    return Effect.gen(function* () {
      const db = yield* Drizzle.DurableObject({ migrations, relations });

      /** Why a response cannot be read or stored here, or null when this poll has that name. */
      const missingTarget = (entryId: string) =>
        Effect.gen(function* () {
          if (
            (yield* db.select({ id: poll.id }).from(poll).where(eq(poll.id, POLL_ROW_ID)))
              .length === 0
          ) {
            return 'NoSuchPoll' as const;
          }
          const entries = yield* db
            .select({ id: rosterEntry.id })
            .from(rosterEntry)
            .where(eq(rosterEntry.id, entryId));
          return entries.length === 0 ? ('NoSuchName' as const) : null;
        });

      return {
        /**
         * Stores the poll and its roster together, or nothing at all.
         * Resolves to false when this object already holds a poll.
         */
        create: (input: NewPoll) =>
          db
            .transaction((tx) =>
              Effect.gen(function* () {
                const inserted = yield* tx
                  .insert(poll)
                  .values({
                    id: POLL_ROW_ID,
                    allianceName: input.allianceName,
                    pin: input.pin,
                    managementKeyHash: input.managementKeyHash,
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
            )
            .pipe(Effect.orDie),
        /**
         * Whether the credentials open this poll. 'missing' when no poll was ever created here, so an
         * empty object answers without storing anything.
         */
        checkAccess: (presented: PresentedCredentials) =>
          Effect.gen(function* () {
            const rows = yield* db
              .select({ pin: poll.pin, managementKeyHash: poll.managementKeyHash })
              .from(poll)
              .where(eq(poll.id, POLL_ROW_ID));
            const found = rows[0];
            return found === undefined ? ('missing' as const) : decideAccess(found, presented);
          }).pipe(Effect.orDie),
        /** Resolves to null when nobody created a poll under this object's name. */
        get: () =>
          Effect.gen(function* () {
            const rows = yield* db
              .select({ allianceName: poll.allianceName })
              .from(poll)
              .where(eq(poll.id, POLL_ROW_ID));
            const found = rows[0];
            if (found === undefined) return null;

            const roster = yield* db
              .select({ id: rosterEntry.id, name: rosterEntry.name })
              .from(rosterEntry)
              .orderBy(asc(rosterEntry.position));
            const responded = new Set(
              (yield* db.select({ id: response.rosterEntryId }).from(response)).map(({ id }) => id),
            );
            const stored: StoredPoll = {
              allianceName: found.allianceName,
              roster: roster.map((entry) => ({ ...entry, responded: responded.has(entry.id) })),
              responseCount: responded.size,
            };
            return stored;
          }).pipe(Effect.orDie),
        /**
         * Everything the results are computed from, in one read: the poll's name, the roster in order
         * and every response without its times. Resolves to null when nobody created a poll here.
         */
        getResultsInput: () =>
          Effect.gen(function* () {
            const rows = yield* db
              .select({ allianceName: poll.allianceName })
              .from(poll)
              .where(eq(poll.id, POLL_ROW_ID));
            const found = rows[0];
            if (found === undefined) return null;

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
            const source: ResultsSource = { allianceName: found.allianceName, roster, responses };
            return source;
          }).pipe(Effect.orDie),
        /** Resolves to the stored response, or to null in it while the name has none. */
        getResponse: (entryId: string) =>
          Effect.gen(function* () {
            const missing = yield* missingTarget(entryId);
            if (missing !== null) return { _tag: missing } as const satisfies ResponseLookup;
            const rows = yield* db
              .select({ rows: response.rows, timeZone: response.timeZone })
              .from(response)
              .where(eq(response.rosterEntryId, entryId));
            const found: StoredResponse | null = rows[0] ?? null;
            return { _tag: 'Found', response: found } as const satisfies ResponseLookup;
          }).pipe(Effect.orDie),
        /**
         * Stores the response of one roster entry. The first submission sets the first-submitted
         * time. Every submission sets the last-changed time.
         */
        putResponse: (entryId: string, input: StoredResponse, now: number) =>
          Effect.gen(function* () {
            const missing = yield* missingTarget(entryId);
            if (missing !== null) return missing;
            yield* db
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
          }).pipe(Effect.orDie),
      };
    });
  }),
) {}
