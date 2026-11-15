import type { Rows } from '@dawn.academy/compromise/Availability';
import type { SlotRule } from '@dawn.academy/compromise/SlotRules';
import { defineRelations } from 'drizzle-orm';
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import { freshGuard, type PinGuard } from './PinGuard.ts';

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
  /** Whether the poll refuses new responses and corrections. The poll creator closes and reopens it. */
  closed: integer('closed', { mode: 'boolean' }).notNull().default(false),
  /**
   * The recent wrong PINs and the time until which the poll refuses every PIN: `PinGuard`. Only
   * times, never who sent them.
   */
  pinGuard: text('pin_guard', { mode: 'json' }).$type<PinGuard>().notNull().default(freshGuard),
  /**
   * The slot rules in the order the poll creator listed them, each with the time it was added.
   * Older objects take the empty list.
   */
  slotRules: text('slot_rules', { mode: 'json' })
    .$type<ReadonlyArray<SlotRule>>()
    .notNull()
    .default([]),
});

/** One row per roster name. The id is generated once and never reused. */
export const rosterEntry = sqliteTable('roster_entry', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  /** Where the name came in the pasted roster. */
  position: integer('position').notNull(),
});

/**
 * At most one per roster entry. Removing the entry removes its response.
 *
 * NOTE: A new table needs nothing from objects that woke before it existed: they get it, empty,
 * with the migration.
 */
export const response = sqliteTable('response', {
  rosterEntryId: text('roster_entry_id')
    .primaryKey()
    .references(() => rosterEntry.id, { onDelete: 'cascade' }),
  /** The rows as entered and normalised, on the player's local clock: `Rows` in `Availability`. */
  rows: text('rows', { mode: 'json' }).$type<Rows>().notNull(),
  /** The name of the player's time zone, as the platform knows it. */
  timeZone: text('time_zone').notNull(),
  /** Milliseconds since the epoch. Set by the first submission and never changed. */
  firstSubmittedAt: integer('first_submitted_at').notNull(),
  /** Milliseconds since the epoch. Set by every submission. */
  lastChangedAt: integer('last_changed_at').notNull(),
});

export const relations = defineRelations({ poll, rosterEntry, response }, () => ({}));
