import { Query } from '@effect/ui';
import { noteRecord } from '@repo/notes/contract/notes';
import { clientQuery, recordValue } from '@repo/sync/ui/client';
import { Schema } from 'effect';

export class Note extends Query.StreamService<Note>()('notes/Note', {
  args: { id: Schema.String },
  success: Schema.UndefinedOr(Schema.declare(noteRecord.is)),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer = this.toLayer(
    clientQuery(({ id }: { id: string }) => recordValue(noteRecord, id)),
  );
}
