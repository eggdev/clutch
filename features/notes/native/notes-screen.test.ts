import { Route, Router } from '@effect/ui';
import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { Locator, Play, TestHost } from '@effect/ui/testing';
import { NotesScreen } from '@features/notes/native/notes-screen';
import { accessClient } from '@repo/access/runtime/client';
import { NativeThemeProvider } from '@repo/design-system/ui/native-theme';
import { nativeTokens } from '@repo/design-system/ui/native-tokens';
import { noteRecord } from '@repo/notes/contract/notes';
import { notesClient } from '@repo/notes/runtime/client';
import { clientOf } from '@repo/sync/contract/define';
import { createPool } from '@repo/sync/runtime/pool';
import { testStamps } from '@repo/sync/testing/pool-state';
import { ClientSync } from '@repo/sync/ui/client';
import { Effect, Layer, Schema } from 'effect';
import { expect, test } from 'vitest';

const field = (label: string): Locator.Locator => ({
  description: `field ${label}`,
  all: (root) => Locator.elements(root).filter((node) => node.props?.accessibilityLabel === label),
});
const routes = Route.union({ Notes: Route.make('/notes') });
const Root = Native.component({
  name: 'NativeNotesTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    NativeThemeProvider(h, { view: () => NotesScreen(h, { props: { spaceId: 'general' } }) }),
});

test('native controls add and rename through the same pool and follow device appearance', async () => {
  const client = clientOf([accessClient, notesClient]);
  const pool = createPool(
    client.commands,
    {
      records: client.contracts.flatMap((contract) => contract.records),
      commands: client.contracts.flatMap((contract) => contract.commands),
    },
    { stamps: testStamps() },
  );
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const device = yield* TestDevice.TestDevice;
        const play = yield* Play.make(Root, {});
        const newNote = field('New note');
        yield* play.fire(newNote, 'input', { value: 'Draft' });
        yield* play.fire(Locator.text('Add', { exact: true }), 'press', {});
        const title = field('Note title');
        yield* play.fire(title, 'input', { value: 'Renamed' });
        yield* play.fire(title, 'blur', {});
        expect(pool.ids(noteRecord)).toHaveLength(1);
        expect(pool.get(noteRecord, pool.ids(noteRecord)[0])?.title).toBe('Renamed');
        device.setColorScheme('dark');
        yield* TestHost.settle;
        const input = play.root.get(title);
        expect(input.props?.color).toBe(nativeTokens.dark.fg);
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          TestDevice.layer('ios'),
          ClientSync.layer(pool),
          Router.memory({ routes, url: '/notes' }),
        ),
      ),
    ),
  );
});
