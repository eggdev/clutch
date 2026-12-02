import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/** The owner records of spaces. Each space belongs to one organization. */
export const spaces = sqliteTable('spaces', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull(),
  name: text('name').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
});

export type SpaceRow = typeof spaces.$inferSelect;

/** Who is in which space. The general space has no rows: every actor is in it. */
export const memberships = sqliteTable(
  'space_memberships',
  {
    organizationId: text('organization_id').notNull(),
    spaceId: text('space_id').notNull(),
    userId: text('user_id').notNull(),
    joinedAt: integer('joined_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.organizationId, table.spaceId, table.userId] })],
);

export type MembershipRow = typeof memberships.$inferSelect;
