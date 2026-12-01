import { Route, Router } from '@effect/ui';
import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { Locator, Play, TestHost } from '@effect/ui/testing';
import { NotesScreen } from '@features/notes/native/notes-screen';
import { accessClient } from '@repo/access/runtime/client';
import { NativeThemeProvider } from '@repo/design-system/ui/native-theme';
import { nativeTokens } from '@repo/design-system/ui/native-tokens';
import { noteRecord, renameNote } from '@repo/notes/contract/notes';
import { notesClient } from '@repo/notes/runtime/client';
import { clientOf } from '@repo/sync/contract/define';
import { createPool } from '@repo/sync/runtime/pool';
import { poolState, testStamps } from '@repo/sync/testing/pool-state';
import { ClientSync } from '@repo/sync/ui/client';
import { Effect, Layer, Schema } from 'effect';
import { expect, test } from 'vitest';

const field = (label: string): Locator.Locator => ({
  description: `field ${label}`,
  all: (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
});
const valueField = (value: unknown): Locator.Locator => ({
  description: `Note field ${String(value)}`,
  all: (root) =>
    field('Note title')
      .all(root)
      .filter((node) => node.props?.['value'] === value),
});

const routes = Route.union({ Notes: Route.make('/notes') });
const Root = Native.component({
  name: 'NativeNotesTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    NativeThemeProvider(h, { view: () => NotesScreen(h, { props: { spaceId: 'general' } }) }),
});

test('native controls create, read, edit and delete through the same pool', async () => {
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
        const id = pool.ids(noteRecord)[0];
        if (id === undefined) {
          throw new Error('The note was not created.');
        }
        expect(pool.get(noteRecord, id)?.title).toBe('Renamed');

        const editor = play.root.get(title);
        pool.run(renameNote, { id, title: 'Remote pristine' });
        yield* TestHost.settle;
        expect(play.root.get(title).props?.['value']).toBe('Remote pristine');
        yield* play.fire(title, 'input', { value: 'Unsaved draft' });
        pool.run(renameNote, { id, title: 'Remote dirty' });
        yield* TestHost.settle;
        expect(play.root.get(title)).toBe(editor);
        expect(play.root.get(title).props?.['value']).toBe('Unsaved draft');
        device.setColorScheme('dark');
        yield* TestHost.settle;
        const input = play.root.get(title);
        expect(input.props?.['color']).toBe(nativeTokens.dark.fg);
        const saved = pool.get(noteRecord, id);
        yield* play.fire(field('Delete note Remote dirty'), 'press', {});
        yield* TestHost.settle;
        expect(pool.get(noteRecord, id)).toBeUndefined();
        expect(play.root.all(title)).toHaveLength(0);

        pool.load(
          poolState({
            lastSyncId: 2,
            tables: {
              Note: Array.from({ length: 2000 }, (_, index) => ({
                ...saved,
                id: `large-${index}`,
                title: `Row ${index}`,
              })),
            },
            groups: ['space:general'],
          }),
        );
        yield* TestHost.settle;
        expect(play.root.all(title).length).toBeGreaterThan(0);
        expect(play.root.all(title).length).toBeLessThanOrEqual(10);
        const first = play.root.all(title)[0]?.props?.['value'];
        yield* play.fire(valueField(first), 'input', { value: 'Draft kept across scrolling' });
        const scroll: Locator.Locator = {
          description: 'Notes viewport',
          all: (root) => Locator.elements(root).filter((node) => node.tag === 'scroll'),
        };
        const viewport = {
          x: 0,
          width: 400,
          height: 400,
          contentWidth: 400,
          contentHeight: 112_000,
        };
        yield* play.fire(scroll, 'scroll', { ...viewport, y: 56_000 });
        expect(play.root.all(valueField('Draft kept across scrolling'))).toHaveLength(0);
        yield* play.fire(scroll, 'scroll', { ...viewport, y: 0 });
        expect(play.root.all(valueField('Draft kept across scrolling'))).toHaveLength(1);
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
