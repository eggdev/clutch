import { readNote } from '@repo/notes/contract/crud';
import { noteRecord } from '@repo/notes/contract/notes';
import { clientQuery, recordValue } from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema, Stream } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class Note extends Query.StreamService<Note>()('notes/Note', {
  args: { id: Schema.String },
  success: Schema.UndefinedOr(Schema.declare(noteRecord.is)),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<Note, never, ClientSync> = this.toLayer(
    clientQuery(({ id }: { id: string }) =>
      recordValue(noteRecord, id).pipe(Stream.map((note) => readNote(note, id))),
    ),
  );
}
