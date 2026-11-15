import { defineRelations } from 'drizzle-orm';
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * Exactly one row per poll object: the object itself is the poll.
 *
 * NOTE: A poll object wakes at whatever migration it last applied, so a column added after
 * the first migration needs a default that older rows can take.
 */
export const poll = sqliteTable('poll', {
  id: integer('id').primaryKey(),
  allianceName: text('alliance_name').notNull(),
  /** Stored readable: the management page shows it. */
  pin: text('pin').notNull().default(''),
  /** The hex SHA-256 of the management secret. An empty hash matches no secret. */
  managementKeyHash: text('management_key_hash').notNull().default(''),
});

/** One row per roster name. The id is generated once and never reused. */
export const rosterEntry = sqliteTable('roster_entry', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  /** Where the name came in the pasted roster. */
  position: integer('position').notNull(),
});

export const relations = defineRelations({ poll, rosterEntry }, () => ({}));
