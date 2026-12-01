import * as NativeRouter from '@effect/ui-native/NativeRouter';
import { TestDevice } from '@effect/ui-native/testing';
import { Locator, Play, TestHost } from '@effect/ui/testing';
import { generalSpaceId } from '@repo/access/contract/access';
import { accessClient } from '@repo/access/runtime/client';
import { AppRoute } from '@repo/application/ui/routes';
import { notesOf } from '@repo/notes/contract/notes';
import { notesClient } from '@repo/notes/runtime/client';
import { clientOf } from '@repo/sync/contract/define';
import { createPool } from '@repo/sync/runtime/pool';
import { ClientSync } from '@repo/sync/ui/client';
import { createReportLog, ReportLog } from '@repo/sync/ui/report-log';
import { Deferred, Effect, Fiber, Layer } from 'effect';
import { expect, test } from 'vitest';

import { App, routed } from '@/src/app';

const mount = (props: Effect.Success<ReturnType<typeof NativeRouter.props<typeof AppRoute>>>) =>
  Play.make(App, props);

const button = (label: string): Locator.Locator => ({
  description: `button ${label}`,
  all: (root) =>
    Locator.elements(root).filter(
      (node) =>
        node.props?.['accessibilityRole'] === 'button' &&
        node.props?.['accessibilityLabel'] === label,
    ),
});

// main.ts mounts the app through `routed`. The mount returns once the root is up, so this proves that the
// Router still hears Back after that, as the iOS edge swipe needs too: both pop the Router's history.
test('Back returns from notes to Home after the mount returns', async () => {
  const client = clientOf([accessClient, notesClient]);
  const pool = createPool(client.commands, {
    records: client.contracts.flatMap((contract) => contract.records),
    commands: client.contracts.flatMap((contract) => contract.commands),
  });
  pool.load({
    lastSyncId: 1,
    tables: {},
    groups: [notesOf.group(generalSpaceId)],
    meta: {},
    pending: [],
  });
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const mounted = yield* Deferred.make<Effect.Success<ReturnType<typeof mount>>>();
        const app = yield* Effect.forkScoped(
          routed(
            NativeRouter.props(AppRoute).pipe(
              Effect.flatMap(mount),
              Effect.flatMap((play) => Deferred.succeed(mounted, play)),
            ),
          ),
        );
        const play = yield* Deferred.await(mounted);
        yield* play.expect(button('Back')).toBeAbsent();
        yield* play.fire(button('Open notes'), 'press', {});
        yield* play.expect(Locator.text('General', { exact: true })).toExist();
        yield* play.expect(button('Home')).toBeAbsent();
        yield* play.fire(button('Back'), 'press', {});
        yield* TestHost.settle;
        expect(play.root.all(button('Open notes'))).toHaveLength(1);
        expect(play.root.all(button('Back'))).toHaveLength(0);
        yield* Fiber.interrupt(app);
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          TestDevice.layer('ios'),
          ClientSync.layer(pool),
          ReportLog.layer(createReportLog()),
        ),
      ),
    ),
  );
});
