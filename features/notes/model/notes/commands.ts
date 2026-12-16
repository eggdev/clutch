import * as Notes from '@repo/notes/contract/notes';
import * as Client from '@repo/sync/ui/client';
import { Effect, Match, Option, Schema, Stream } from 'effect';
import { Command } from 'effect/ui';

export const Change = Schema.Union([
  Schema.Struct({ kind: Schema.Literal('new'), title: Schema.String }),
  Schema.Struct({ kind: Schema.Literal('edit'), id: Schema.String, title: Schema.String }),
  Schema.Struct({ kind: Schema.Literal('delete'), id: Schema.String }),
]);

/** Track each local write independently. A batch can refuse several transactions in one tick. */
function rejected(pool: Client.SyncClient, transactionId: string) {
  return Client.watchSnapshot(
    () => {
      if (pool.lastRejection()?.transactionId === transactionId) {
        return true;
      }
      return pool.isPending(transactionId) ? undefined : false;
    },
    (changed) => {
      const stopRejection = pool.watchRejection(changed);
      const stopChange = pool.onChange(changed);
      return () => {
        stopRejection();
        stopChange();
      };
    },
  ).pipe(
    Stream.filter((outcome) => outcome !== undefined),
    Stream.runHead,
    Effect.map(Option.getOrThrow),
  );
}

export class WriteNote extends Command.Service<WriteNote>()('notes/WriteNote', {
  args: { spaceId: Schema.String, actorKey: Schema.String, change: Change },
  success: Schema.Boolean,
  mode: 'concurrent',
}) {
  static readonly layer = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) =>
        ({ spaceId, actorKey, change }) =>
          Effect.suspend(() => {
            // The pool may have changed owners before the command starts.
            if (actorKey !== pool.actorKey()) {
              return Effect.succeed(false);
            }
            const transactionId = Match.value(change).pipe(
              Match.discriminatorsExhaustive('kind')({
                new: ({ title }) => pool.run(Notes.createNote, { spaceId, title }),

                edit: ({ id, title }) => pool.run(Notes.renameNote, { id, title }),

                delete: ({ id }) => pool.run(Notes.deleteNote, { id }),
              }),
            );
            return rejected(pool, transactionId);
          }),
    ),
  );
}
