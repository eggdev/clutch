import { spaceNoteCountRecord } from '@repo/notes/contract/notes';
import { clientQuery, recordValue } from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class SpaceNoteCount extends Query.StreamService<SpaceNoteCount>()('notes/SpaceNoteCount', {
  args: { spaceId: Schema.String },
  success: Schema.UndefinedOr(Schema.declare(spaceNoteCountRecord.is)),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<SpaceNoteCount, never, ClientSync> = this.toLayer(
    clientQuery(({ spaceId }: { spaceId: string }) => recordValue(spaceNoteCountRecord, spaceId)),
  );
}
