import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/** The owner records of notes. Each note belongs to one space of one organization. */
export const notes = sqliteTable('notes', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull(),
  spaceId: text('space_id').notNull().default('general'),
  title: text('title').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
});

export type NoteRow = typeof notes.$inferSelect;

/** The note count of each space, written by the `count-notes` job. */
export const spaceNoteCounts = sqliteTable(
  'space_note_counts',
  {
    organizationId: text('organization_id').notNull(),
    spaceId: text('space_id').notNull(),
    noteCount: integer('note_count').notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.organizationId, table.spaceId] })],
);

export type SpaceNoteCountRow = typeof spaceNoteCounts.$inferSelect;
