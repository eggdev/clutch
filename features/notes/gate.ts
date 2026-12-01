import { Command, Router } from '@effect/ui';
import { generalSpaceId } from '@repo/access/contract/access';
import { AppRoute } from '@repo/application/ui/routes';
import { notesOf } from '@repo/notes/contract/notes';
import { ClientSync, loadGroup } from '@repo/sync/ui/client';
import { Effect, Schema } from 'effect';

/** The feature gate loads the chosen group before the router draws its screen. */
export class OpenNotes extends Command.Service<OpenNotes>()('notes/OpenNotes', {
  args: { spaceId: Schema.String },
  mode: 'switch',
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const pool = yield* ClientSync;
      const router = yield* Router.Router;
      return ({ spaceId }) =>
        loadGroup(notesOf, spaceId).pipe(
          Effect.provideService(ClientSync, pool),
          Effect.andThen(() =>
            router.push(AppRoute.Notes({ search: { space: spaceId || generalSpaceId } })),
          ),
        );
    }),
  );
}
