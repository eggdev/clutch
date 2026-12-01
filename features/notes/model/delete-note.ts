import { Command } from '@effect/ui';
import { deleteNote } from '@repo/notes/contract/notes';
import { ClientSync } from '@repo/sync/ui/client';
import { Effect, Schema } from 'effect';

export class DeleteNote extends Command.Service<DeleteNote>()('notes/DeleteNote', {
  args: { id: Schema.String },
  mode: 'queue',
}) {
  static readonly layer = this.toLayer(
    ClientSync.pipe(
      Effect.map((pool) => (input) => Effect.sync(() => pool.run(deleteNote, input))),
    ),
  );
}
