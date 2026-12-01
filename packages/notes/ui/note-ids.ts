import { Query } from '@effect/ui';
import { noteRecord } from '@repo/notes/contract/notes';
import { clientQuery, recordIds } from '@repo/sync/ui/client';
import { Schema } from 'effect';

export class NoteIds extends Query.StreamService<NoteIds>()('notes/NoteIds', {
  args: { spaceId: Schema.String },
  success: Schema.Array(Schema.String),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer = this.toLayer(
    clientQuery(({ spaceId }: { spaceId: string }) =>
      recordIds(
        noteRecord,
        { by: 'createdAt', direction: 'desc' },
        { field: 'spaceId', equals: spaceId },
      ),
    ),
  );
}
