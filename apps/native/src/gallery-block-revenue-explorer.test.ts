import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockRevenueExplorer } from '@/src/gallery-block-revenue-explorer';

const Inner = Native.component({
  name: 'NativeRevenueExplorerInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockRevenueExplorer(h)['block-revenue-explorer'](),
});

const Root = Native.component({
  name: 'NativeRevenueExplorerTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']) === label),
  );

test('native revenue explorer switches range and toggles series', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Recurring revenue');
      expect(play.root.text()).toContain('Nov 2025 to Oct 2026, 12 months');

      yield* play.fire(labelled('6M'), 'press');
      expect(play.root.text()).toContain('May 2026 to Oct 2026, 6 months');

      yield* play.fire(labelled('Lost'), 'press');
      expect(play.root.get(labelled('Lost')).props?.['accessibilityState']).toEqual({
        selected: false,
      });
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
