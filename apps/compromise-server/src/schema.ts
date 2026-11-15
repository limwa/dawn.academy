import { defineRelations } from 'drizzle-orm';
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/** Exactly one row per poll object: the object itself is the poll. */
export const poll = sqliteTable('poll', {
  id: integer('id').primaryKey(),
  allianceName: text('alliance_name').notNull(),
});

export const relations = defineRelations({ poll }, () => ({}));
