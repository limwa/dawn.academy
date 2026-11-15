import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { describe, expect, test } from 'vitest';

import { freshGuard } from './PinGuard.ts';

const migrationsDirectory = join(import.meta.dirname, '../drizzle');

/** The migration folders in the order Drizzle applies them: by their timestamp prefix. */
const migrations = readdirSync(migrationsDirectory, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

/** What the `pin_guard` column holds for a poll that has had no wrong PINs: `freshGuard`. */
const noWrongPins = JSON.stringify(freshGuard);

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
      {
        id: 1,
        alliance_name: 'Dawn',
        pin: '',
        management_key_hash: '',
        closed: 0,
        pin_guard: noWrongPins,
        slot_rules: '[]',
      },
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

describe('responses', () => {
  test('a poll and its roster stored before responses existed survive, with no responses', () => {
    const database = new DatabaseSync(':memory:');
    const [first, second, ...later] = migrations;
    if (first === undefined || second === undefined) throw new Error('missing migrations');
    apply(database, first);
    apply(database, second);
    database.exec("INSERT INTO poll (id, alliance_name, pin) VALUES (1, 'Dawn', '1234')");
    database.exec("INSERT INTO roster_entry (id, name, position) VALUES ('a', 'Ana', 0)");
    for (const name of later) apply(database, name);

    expect(database.prepare('SELECT count(*) AS n FROM roster_entry').get()).toEqual({ n: 1 });
    expect(database.prepare('SELECT count(*) AS n FROM response').get()).toEqual({ n: 0 });
  });

  test('a response holds rows, a time zone and both times, and goes with its roster entry', () => {
    const database = new DatabaseSync(':memory:');
    database.exec('PRAGMA foreign_keys = ON');
    for (const name of migrations) apply(database, name);
    database.exec("INSERT INTO poll (id, alliance_name) VALUES (1, 'Dawn')");
    database.exec("INSERT INTO roster_entry (id, name, position) VALUES ('a', 'Ana', 0)");
    database.exec(
      `INSERT INTO response (roster_entry_id, rows, time_zone, first_submitted_at, last_changed_at)
       VALUES ('a', '[]', 'Europe/Lisbon', 1, 2)`,
    );
    expect(database.prepare('SELECT * FROM response').all()).toEqual([
      {
        roster_entry_id: 'a',
        rows: '[]',
        time_zone: 'Europe/Lisbon',
        first_submitted_at: 1,
        last_changed_at: 2,
      },
    ]);

    database.exec("DELETE FROM roster_entry WHERE id = 'a'");
    expect(database.prepare('SELECT count(*) AS n FROM response').get()).toEqual({ n: 0 });
  });
});

describe('closing', () => {
  const closedAt = migrations.findIndex((folder) => folder.endsWith('_add_closed'));
  const withoutClosed = migrations.slice(0, closedAt);

  test('a poll, its roster and its responses stored before closing existed survive, open', () => {
    const database = new DatabaseSync(':memory:');
    database.exec('PRAGMA foreign_keys = ON');
    for (const name of withoutClosed) apply(database, name);
    database.exec("INSERT INTO poll (id, alliance_name, pin) VALUES (1, 'Dawn', '1234')");
    database.exec("INSERT INTO roster_entry (id, name, position) VALUES ('a', 'Ana', 0)");
    database.exec(
      `INSERT INTO response (roster_entry_id, rows, time_zone, first_submitted_at, last_changed_at)
       VALUES ('a', '[]', 'UTC', 1, 2)`,
    );
    for (const name of migrations.slice(closedAt)) apply(database, name);

    expect(database.prepare('SELECT closed FROM poll').all()).toEqual([{ closed: 0 }]);
    // Adding a column must not rebuild a table: that would drop the responses with the roster.
    expect(database.prepare('SELECT count(*) AS n FROM roster_entry').get()).toEqual({ n: 1 });
    expect(database.prepare('SELECT count(*) AS n FROM response').get()).toEqual({ n: 1 });
  });

  test('closing is a column added to the poll, never a table rebuilt', () => {
    const sql = readFileSync(
      join(
        migrationsDirectory,
        migrations.find((name) => name.endsWith('_add_closed'))!,
        'migration.sql',
      ),
      'utf8',
    );
    expect(sql).toMatch(/^ALTER TABLE `poll` ADD `closed`/);
    expect(sql).not.toMatch(/DROP TABLE|RENAME TO/i);
  });
});

describe('wrong-PIN guard', () => {
  const guardAt = migrations.findIndex((folder) => folder.endsWith('_add_pin_guard'));

  test('a poll stored before the guard existed survives it, with nothing counted and not locked', () => {
    const database = new DatabaseSync(':memory:');
    database.exec('PRAGMA foreign_keys = ON');
    for (const name of migrations.slice(0, guardAt)) apply(database, name);
    database.exec(
      "INSERT INTO poll (id, alliance_name, pin, management_key_hash) VALUES (1, 'Dawn', '1234', 'abc')",
    );
    database.exec("INSERT INTO roster_entry (id, name, position) VALUES ('a', 'Ana', 0)");
    database.exec(
      `INSERT INTO response (roster_entry_id, rows, time_zone, first_submitted_at, last_changed_at)
       VALUES ('a', '[]', 'UTC', 1, 2)`,
    );
    for (const name of migrations.slice(guardAt)) apply(database, name);

    expect(database.prepare('SELECT pin, pin_guard FROM poll').all()).toEqual([
      { pin: '1234', pin_guard: noWrongPins },
    ]);
    expect(JSON.parse(noWrongPins)).toEqual({ attempts: [], lockedUntil: 0 });
    expect(database.prepare('SELECT count(*) AS n FROM roster_entry').get()).toEqual({ n: 1 });
    expect(database.prepare('SELECT count(*) AS n FROM response').get()).toEqual({ n: 1 });
  });

  test('the guard is a column added to the poll, never a table rebuilt', () => {
    const sql = readFileSync(
      join(migrationsDirectory, migrations[guardAt]!, 'migration.sql'),
      'utf8',
    );
    expect(sql).toMatch(/^ALTER TABLE `poll` ADD `pin_guard`/);
    expect(sql).not.toMatch(/DROP TABLE|RENAME TO/i);
  });
});

describe('slot rules', () => {
  const withoutRules = migrations.filter((folder) => !folder.endsWith('_add_slot_rules'));

  test('a poll, its roster and its responses stored before slot rules existed survive, with no rules', () => {
    const database = new DatabaseSync(':memory:');
    database.exec('PRAGMA foreign_keys = ON');
    for (const name of withoutRules) apply(database, name);
    database.exec("INSERT INTO poll (id, alliance_name, pin) VALUES (1, 'Dawn', '1234')");
    database.exec("INSERT INTO roster_entry (id, name, position) VALUES ('a', 'Ana', 0)");
    database.exec(
      `INSERT INTO response (roster_entry_id, rows, time_zone, first_submitted_at, last_changed_at)
       VALUES ('a', '[]', 'UTC', 1, 2)`,
    );
    for (const name of migrations.filter((folder) => !withoutRules.includes(folder))) {
      apply(database, name);
    }

    expect(database.prepare('SELECT slot_rules FROM poll').all()).toEqual([{ slot_rules: '[]' }]);
    // Adding a column must not rebuild a table: that would drop the responses with the roster.
    expect(database.prepare('SELECT count(*) AS n FROM roster_entry').get()).toEqual({ n: 1 });
    expect(database.prepare('SELECT count(*) AS n FROM response').get()).toEqual({ n: 1 });
  });

  test('the rules are one column added to the poll, never a table rebuilt', () => {
    const sql = readFileSync(
      join(
        migrationsDirectory,
        migrations.find((name) => name.endsWith('_add_slot_rules'))!,
        'migration.sql',
      ),
      'utf8',
    );
    expect(sql).toMatch(/^ALTER TABLE `poll` ADD `slot_rules`/);
    expect(sql).not.toMatch(/DROP TABLE|RENAME TO/i);
  });
});
