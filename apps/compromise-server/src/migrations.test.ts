import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { describe, expect, test } from 'vitest';

const migrationsDirectory = join(import.meta.dirname, '../drizzle');

/** The migration folders in the order Drizzle applies them: by their timestamp prefix. */
const migrations = readdirSync(migrationsDirectory, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

const apply = (database: DatabaseSync, name: string) => {
  const sql = readFileSync(join(migrationsDirectory, name, 'migration.sql'), 'utf8');
  for (const statement of sql.split('--> statement-breakpoint')) database.exec(statement);
};

describe('migrations', () => {
  test('a poll created before the PIN and key columns survives the later migrations', () => {
    const [first, ...later] = migrations;
    if (first === undefined) throw new Error('no migrations');
    const database = new DatabaseSync(':memory:');

    apply(database, first);
    database.exec("INSERT INTO poll (id, alliance_name) VALUES (1, 'Dawn')");
    for (const name of later) apply(database, name);

    expect(database.prepare('SELECT * FROM poll').all()).toEqual([
      { id: 1, alliance_name: 'Dawn', pin: '', management_key_hash: '' },
    ]);
    expect(database.prepare('SELECT count(*) AS n FROM roster_entry').get()).toEqual({ n: 0 });
  });

  test('a new object takes every migration in order', () => {
    const database = new DatabaseSync(':memory:');
    for (const name of migrations) apply(database, name);
    database.exec(
      "INSERT INTO poll (id, alliance_name, pin, management_key_hash) VALUES (1, 'Dawn', '1234', 'abc')",
    );
    database.exec("INSERT INTO roster_entry (id, name, position) VALUES ('a', 'Ana', 0)");
    expect(database.prepare('SELECT name FROM roster_entry').all()).toEqual([{ name: 'Ana' }]);
  });
});
