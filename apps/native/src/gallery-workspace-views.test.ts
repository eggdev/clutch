import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryWorkspaceViews } from '@/src/gallery-workspace-views';

type Route = 'data-grid' | 'filter-builder' | 'pipeline-board';

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === label),
  );

const root = (name: string, route: Route) => {
  const Inner = Native.component({
    name: `${name}Inner`,
    reads: nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryWorkspaceViews(h)[route](),
  });
  return Native.component({ name, model: Schema.Null, message: Schema.Never }).make({
    init: () => null,
    update: {},
    view: (h) => NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

const run = <A>(body: Effect.Effect<A, unknown, never>) =>
  Effect.runPromise(
    Effect.scoped(body as Effect.Effect<A, unknown, never>).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<A, unknown, never>,
  );

test('native data grid sorts by a header and walks the pages', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(root('NativeWorkspaceGrid', 'data-grid'), {});
      yield* TestHost.settle;
      const text = () => play.root.text();
      expect(text()).toContain('Amara Okafor');
      expect(text()).not.toContain('Farid Nasser');

      yield* play.fire(labelled('Monthly cost'), 'press');
      yield* TestHost.settle;
      expect(text().indexOf('Ines Moreau')).toBeLessThan(text().indexOf('Dana Levi'));

      yield* play.fire(labelled('Go to next page'), 'press');
      yield* TestHost.settle;
      expect(text()).toContain('6 - 10 of 12');
    }) as never,
  ));

test('native filter builder swaps an operator, adds, duplicates and removes rules', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(root('NativeWorkspaceFilters', 'filter-builder'), {});
      yield* TestHost.settle;
      const text = () => play.root.text();
      const press = (label: string) =>
        Effect.gen(function* () {
          yield* play.fire(labelled(label), 'press');
          yield* TestHost.settle;
        });
      expect(text()).toContain('Status');
      expect(text()).toContain('2 selected');

      yield* press('Priority operator, has any of');
      yield* press('has none of');
      expect(text()).toContain('has none of');
      expect(text()).toContain('2 filters');

      yield* press('Add filter');
      yield* press('Title');
      expect(text()).toContain('Enter text');
      expect(text()).toContain('3 filters');

      yield* press('Priority filter options');
      yield* press('Duplicate');
      expect(text()).toContain('4 filters');

      yield* press('Title filter options');
      yield* press('Remove');
      expect(text()).toContain('3 filters');
      expect(text()).not.toContain('Enter text');

      yield* press('Clear');
      expect(text()).toContain('0 filters');
      expect(text()).not.toContain('Status');
    }) as never,
  ));

test('native filter builder types a text value into a chip', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(root('NativeWorkspaceFilterText', 'filter-builder'), {});
      yield* TestHost.settle;
      yield* play.fire(labelled('Add filter'), 'press');
      yield* TestHost.settle;
      yield* play.fire(labelled('Title'), 'press');
      yield* TestHost.settle;
      yield* play.fire(labelled('Title value, Enter text'), 'press');
      yield* TestHost.settle;
      const editor = Locator.make('value editor', (tree) =>
        Locator.elements(tree).filter(
          (n) =>
            n.props?.['accessibilityLabel'] === 'Title contains' &&
            n.props?.['placeholder'] === 'Type a value…',
        ),
      );
      yield* play.fire(editor, 'input', { value: 'login' });
      yield* TestHost.settle;
      expect(play.root.text()).toContain('login');
    }) as never,
  ));

test('native pipeline board filters cards and moves one between stages', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(root('NativeWorkspaceBoard', 'pipeline-board'), {});
      yield* TestHost.settle;
      const text = () => play.root.text();
      for (const stage of ['To call', 'Called', 'Qualified']) {
        expect(text()).toContain(stage);
      }

      yield* play.fire(labelled('Filter cards'), 'input', { value: 'maren' });
      yield* TestHost.settle;
      expect(text()).toContain('Maren Voss');
      expect(text()).not.toContain('Tobias Kern');
      yield* play.fire(labelled('Clear search'), 'press');
      yield* TestHost.settle;

      yield* play.fire(labelled('List'), 'press');
      yield* TestHost.settle;
      expect(play.root.get(labelled('List')).props?.['accessibilityState']).toEqual({
        checked: true,
      });
      yield* play.fire(labelled('Move Maren Voss to Called'), 'press');
      yield* TestHost.settle;
      expect(text()).toContain('Maren Voss moved to Called, position 3.');
    }) as never,
  ));
