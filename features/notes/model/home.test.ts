import { expect, test } from 'bun:test';

import { Component, Router } from '@effect/ui';
import { TestHost } from '@effect/ui/testing';
import { OpenNotes } from '@features/notes/gate';
import {
  HomeMessage,
  notesHomeDefinition,
  notesHomeLogic,
  notesSpaceId,
} from '@features/notes/model/home';
import { generalSpaceId } from '@repo/access/contract/access';
import { AppRoute } from '@repo/application/ui/routes';
import { createPool } from '@repo/sync/runtime/pool';
import { ClientSync } from '@repo/sync/ui/client';
import { Deferred, Effect, Layer } from 'effect';

const Home = Component.define(notesHomeDefinition)
  .make({
    ...notesHomeLogic,
    view: (h) => h.el('span').children('Home'),
  })
  .pipe(Component.provide(OpenNotes.layer));

test('the shared Home opens General through the loading gate before navigating', async () => {
  const pool = createPool([], { records: [], commands: [] });
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const requested = yield* Deferred.make<string>();
        const detach = pool.onLoadRequest((group) =>
          Deferred.doneUnsafe(requested, Effect.succeed(group)),
        );
        yield* Effect.addFinalizer(() => Effect.sync(detach));
        const router = yield* Router.Router;
        const home = yield* TestHost.mount(Home, {});
        home.send(HomeMessage.ClickedOpenNotes());
        yield* TestHost.settle;
        expect(yield* Deferred.await(requested)).toBe(`space:${generalSpaceId}`);
        expect(router.location().route).toEqual(AppRoute.Home());
        pool.applyGroups([`space:${generalSpaceId}`], []);
        yield* TestHost.settle;
        expect(router.location().route).toEqual(
          AppRoute.Notes({ search: { space: generalSpaceId } }),
        );
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          ClientSync.layer(pool),
          Router.memory({ routes: AppRoute, url: '/' }),
        ),
      ),
    ),
  );
});

test('route space resolution preserves explicit spaces and defaults missing or empty ones', () => {
  expect(notesSpaceId()).toBe(generalSpaceId);
  expect(notesSpaceId('')).toBe(generalSpaceId);
  expect(notesSpaceId('design & planning/?')).toBe('design & planning/?');
});
