import * as Effect from 'effect/Effect';

/** The one row of the `poll` table. */
export const POLL_ROW_ID = 1;

/**
 * A poll object's own SQLite file, as far as knowing what it holds goes. In the object it is the
 * platform's storage. Nothing here creates a table, so that asking costs a code nobody created
 * nothing: its object stays empty.
 */
export interface ObjectStorage {
  /** Runs one statement and returns its rows. */
  readonly query: (sql: string) => Effect.Effect<ReadonlyArray<Record<string, unknown>>>;
  /** Deletes everything the object stores, every table included. */
  readonly deleteAll: Effect.Effect<void>;
}

/** The tables the object made: neither SQLite's nor the platform's own (`_cf_…`), which it never stores in. */
const ownTables = (storage: ObjectStorage) =>
  storage
    .query(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\'",
    )
    .pipe(Effect.map((rows) => rows.map((row) => String(row['name']))));

/** Whether a poll was created in this object and is still there. */
export const holdsPoll = (storage: ObjectStorage) =>
  Effect.gen(function* () {
    if (!(yield* ownTables(storage)).includes('poll')) return false;
    const rows = yield* storage.query(`SELECT id FROM poll WHERE id = ${POLL_ROW_ID}`);
    return rows.length > 0;
  });

/**
 * What an object holds when it wakes: 'Poll' when a poll was created in it, else 'Empty'. An
 * object that holds tables but no poll is emptied first: the tables an older version made for a
 * code nobody created, and what is left of a poll that expired in the middle of deleting itself.
 */
export const settleOnWake = (storage: ObjectStorage) =>
  Effect.gen(function* () {
    if (yield* holdsPoll(storage)) return 'Poll' as const;
    if ((yield* ownTables(storage)).length > 0) yield* storage.deleteAll;
    return 'Empty' as const;
  });
