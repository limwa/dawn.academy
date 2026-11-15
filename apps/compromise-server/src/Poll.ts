import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Drizzle from '@alchemy.run/drizzle/Cloudflare';
import { asc, eq } from 'drizzle-orm';
import * as Effect from 'effect/Effect';

import {
  decideAccess,
  type NewPoll,
  type PresentedCredentials,
  type StoredPoll,
} from './Handlers.ts';
import { poll, relations, rosterEntry } from './schema.ts';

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
            // Responses arrive with their own ticket; until then nobody has responded.
            const stored: StoredPoll = {
              allianceName: found.allianceName,
              roster,
              responseCount: 0,
            };
            return stored;
          }).pipe(Effect.orDie),
      };
    });
  }),
) {}
