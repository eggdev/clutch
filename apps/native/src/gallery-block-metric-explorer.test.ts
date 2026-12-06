import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockMetricExplorer } from '@/src/gallery-block-metric-explorer';

const Inner = Native.component({
  name: 'NativeMetricExplorerInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMetricExplorer(h)['block-metric-explorer'](),
});

const Root = Native.component({
  name: 'NativeMetricExplorerTest',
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

test('native metric explorer switches metric, pins week on chart tap, and clears pin', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Compare two weeks');
      expect(play.root.text()).toContain('Bookings by week');

      yield* play.fire(labelled('No-shows'), 'press');
      expect(play.root.text()).toContain('No-shows by week');

      yield* play.fire(labelled('No-shows by week chart'), 'pointerDown', { offsetX: 80 });
      expect(play.root.text()).toContain('Clear pin');

      yield* play.fire(labelled('Clear pin'), 'press');
      expect(play.root.text()).not.toContain('Clear pin');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
