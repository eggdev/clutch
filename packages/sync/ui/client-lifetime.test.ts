import { expect, test } from 'bun:test';

import { clientLifetime } from '@repo/sync/ui/client-lifetime';
import { Effect } from 'effect';

test('failed session clearing retries with writable views unmounted and restarts once', async () => {
  const events: Array<string> = [];
  let attempts = 0;
  const session = {
    ended: Effect.succeed(null),
    clear: () => {
      events.push('clear');
      return ++attempts === 1
        ? Promise.reject(new Error('Storage unavailable'))
        : Promise.resolve();
    },
  };
  await Effect.runPromise(
    clientLifetime(
      () =>
        Promise.resolve({
          session,
          dispose: () => {
            events.push('dispose');
            return Promise.resolve();
          },
        }),
      () =>
        Effect.acquireRelease(
          Effect.sync(() => {
            events.push('mount');
          }),
          () =>
            Effect.sync(() => {
              events.push('unmount');
            }),
        ).pipe(Effect.andThen(Effect.never)),
      (reason) =>
        Effect.sync(() => {
          expect(reason).toContain('Storage unavailable');
          events.push('retry');
        }),
    ).pipe(
      Effect.tap(() =>
        Effect.sync(() => {
          events.push('restart');
        }),
      ),
    ),
  );
  expect(events).toEqual(['mount', 'unmount', 'clear', 'retry', 'clear', 'dispose', 'restart']);
});
