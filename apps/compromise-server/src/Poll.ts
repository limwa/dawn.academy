import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Drizzle from '@alchemy.run/drizzle/Cloudflare';
import { eq } from 'drizzle-orm';
import * as Effect from 'effect/Effect';

import { poll, relations } from './schema.ts';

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
        /** Resolves to false when this object already holds a poll. */
        create: (allianceName: string) =>
          db
            .insert(poll)
            .values({ id: POLL_ROW_ID, allianceName })
            .onConflictDoNothing()
            .returning({ id: poll.id })
            .pipe(
              Effect.map((inserted) => inserted.length > 0),
              Effect.orDie,
            ),
        /** Resolves to null when nobody created a poll under this object's name. */
        get: () =>
          db
            .select({ allianceName: poll.allianceName })
            .from(poll)
            .where(eq(poll.id, POLL_ROW_ID))
            .pipe(
              Effect.map((rows) => rows[0] ?? null),
              Effect.orDie,
            ),
      };
    });
  }),
) {}
