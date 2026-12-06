import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockPivotBuilder } from '@/src/gallery-block-pivot-builder';

const Inner = Native.component({
  name: 'NativePivotBuilderInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockPivotBuilder(h)['block-pivot-builder'](),
});

const Root = Native.component({
  name: 'NativePivotBuilderTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );

test('native pivot builder renders totals, folds rows, clears and restores', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Bookings pivot');
      expect(play.root.text()).toContain('5,398 bookings in total.');
      expect(play.root.text()).toContain('Harbour Street');

      yield* play.fire(labelled('Fold Harbour Street'), 'press');
      yield* play.fire(labelled('Unfold Harbour Street'), 'press');

      yield* play.fire(labelled('Clear the table'), 'press');
      expect(play.root.text()).toContain('Add a figure to Values to see totals.');

      yield* play.fire(labelled('Restore the table'), 'press');
      expect(play.root.text()).toContain('5,398 bookings in total.');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
