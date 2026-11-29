import { Query } from '@effect/ui';
import { spaceNoteCountRecord } from '@repo/notes/contract/notes';
import { clientQuery, recordValue } from '@repo/sync/ui/client';
import { Schema } from 'effect';

export class SpaceNoteCount extends Query.StreamService<SpaceNoteCount>()('notes/SpaceNoteCount', {
  args: { spaceId: Schema.String },
  success: Schema.UndefinedOr(Schema.declare(spaceNoteCountRecord.is)),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer = this.toLayer(
    clientQuery(({ spaceId }: { spaceId: string }) => recordValue(spaceNoteCountRecord, spaceId)),
  );
}
