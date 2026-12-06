import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockMrrWaterfall } from '@/src/gallery-block-mrr-waterfall';

const Inner = Native.component({
  name: 'NativeMrrWaterfallInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMrrWaterfall(h)['block-mrr-waterfall'](),
});

const Root = Native.component({
  name: 'NativeMrrWaterfallTest',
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

test('native mrr waterfall switches period, unit, and selected bar', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Revenue bridge');
      expect(play.root.text()).toContain('Recurring revenue, September 2026');
      expect(play.root.text()).toContain('Calder Physio');

      yield* play.fire(labelled('Upgrades:'), 'press');
      expect(play.root.text()).toContain('Accounts that upgraded');
      expect(play.root.text()).toContain('Hollin Dental');

      yield* play.fire(labelled('Q3'), 'press');
      expect(play.root.text()).toContain('Recurring revenue, the third quarter of 2026');

      yield* play.fire(labelled('Percent'), 'press');
      expect(play.root.text()).toContain('%');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
