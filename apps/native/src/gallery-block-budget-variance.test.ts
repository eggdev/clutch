import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockBudgetVariance } from '@/src/gallery-block-budget-variance';

const Inner = Native.component({
  name: 'NativeBudgetVarianceInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockBudgetVariance(h)['block-budget-variance'](),
});

const Root = Native.component({
  name: 'NativeBudgetVarianceTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: RegExp | string) =>
  Locator.make(String(label), (root) =>
    Locator.elements(root).filter((n) => {
      const name = n.props?.['accessibilityLabel'];
      return (
        typeof name === 'string' && (typeof label === 'string' ? name === label : label.test(name))
      );
    }),
  );

test('native budget variance opens one team at a time', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Fernhill operating spend, October 2026');
      expect(play.root.text()).toContain('Cloud hosting');
      expect(play.root.text()).not.toContain('Paid search');

      yield* play.fire(labelled(/^Growth, /u), 'press');
      expect(play.root.text()).toContain('Paid search');
      expect(play.root.text()).not.toContain('Cloud hosting');

      yield* play.fire(labelled(/^Growth, /u), 'press');
      expect(play.root.text()).not.toContain('Paid search');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native budget variance rescales every team to the picked period', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('$93.4K of $101.0K');

      yield* play.fire(labelled('Quarter'), 'press');
      expect(play.root.text()).toContain('July to October 2026');
      expect(play.root.text()).toContain('$394.5K of $404.0K');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
