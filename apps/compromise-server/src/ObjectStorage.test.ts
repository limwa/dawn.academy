import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import * as Effect from 'effect/Effect';
import { describe, expect, test } from 'vitest';

import { holdsPoll, type ObjectStorage, settleOnWake } from './ObjectStorage.ts';

const migrationsDirectory = join(import.meta.dirname, '../drizzle');

/** Every committed migration, applied in order, as a new object would take them. */
const applyMigrations = (database: DatabaseSync) => {
  const names = readdirSync(migrationsDirectory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  for (const name of names) {
    const sql = readFileSync(join(migrationsDirectory, name, 'migration.sql'), 'utf8');
    for (const statement of sql.split('--> statement-breakpoint')) database.exec(statement);
  }
  database.exec('CREATE TABLE __alchemy_migrations (id TEXT PRIMARY KEY)');
  database.exec("INSERT INTO __alchemy_migrations (id) VALUES ('applied')");
};

/** Every table in the file, the platform's own included. */
const tablesIn = (database: DatabaseSync) =>
  database
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
    .all()
    .map((row) => row['name']);

/**
 * An object's SQLite file, as `node:sqlite` holds it. `deleteAll` empties the file as the
 * platform's does, its own tables included, and is counted.
 */
const makeObject = () => {
  const database = new DatabaseSync(':memory:');
  const deleted = { count: 0 };
  const storage: ObjectStorage = {
    query: (sql) => Effect.sync(() => database.prepare(sql).all()),
    deleteAll: Effect.sync(() => {
      deleted.count += 1;
      for (const name of tablesIn(database)) database.exec(`DROP TABLE "${String(name)}"`);
    }),
  };
  return { database, storage, deleted };
};

describe('a poll object waking', () => {
  test('with nothing stored, stores nothing: no table, no migration bookkeeping', async () => {
    const { database, storage, deleted } = makeObject();
    expect(await Effect.runPromise(settleOnWake(storage))).toBe('Empty');
    expect(tablesIn(database)).toEqual([]);
    expect(deleted.count).toBe(0);
  });

  test('with tables but no poll, as an unused code or an expired poll left it, is emptied', async () => {
    const { database, storage } = makeObject();
    applyMigrations(database);
    expect(await Effect.runPromise(settleOnWake(storage))).toBe('Empty');
    expect(tablesIn(database)).toEqual([]);
  });

  test('holding a poll, keeps everything', async () => {
    const { database, storage, deleted } = makeObject();
    applyMigrations(database);
    database.exec("INSERT INTO poll (id, alliance_name) VALUES (1, 'Dawn')");
    expect(await Effect.runPromise(settleOnWake(storage))).toBe('Poll');
    expect(database.prepare('SELECT alliance_name FROM poll').all()).toEqual([
      { alliance_name: 'Dawn' },
    ]);
    expect(deleted.count).toBe(0);
  });

  test('with only the platform’s own tables, is left alone', async () => {
    const { database, storage, deleted } = makeObject();
    database.exec('CREATE TABLE _cf_KV (key TEXT PRIMARY KEY, value BLOB)');
    expect(await Effect.runPromise(settleOnWake(storage))).toBe('Empty');
    expect(deleted.count).toBe(0);
  });
});

describe('asking whether an object holds a poll', () => {
  test('creates nothing in an object that holds none', async () => {
    const { database, storage } = makeObject();
    expect(await Effect.runPromise(holdsPoll(storage))).toBe(false);
    expect(tablesIn(database)).toEqual([]);
  });

  test('is false once the poll row is gone, and true while it is there', async () => {
    const { database, storage } = makeObject();
    applyMigrations(database);
    expect(await Effect.runPromise(holdsPoll(storage))).toBe(false);
    database.exec("INSERT INTO poll (id, alliance_name) VALUES (1, 'Dawn')");
    expect(await Effect.runPromise(holdsPoll(storage))).toBe(true);
  });
});
