import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockHorizonChart } from '@/src/gallery-block-horizon-chart';

const Inner = Native.component({
  name: 'NativeHorizonChartInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockHorizonChart(h)['block-horizon-chart'](),
});

const Root = Native.component({
  name: 'NativeHorizonChartTest',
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

test('native horizon chart renders 12 series and switches band count', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Bookings by appointment type');
      expect(play.root.text()).toContain('Blood test');
      expect(play.root.text()).toContain('0–20%');

      yield* play.fire(labelled('4'), 'press');
      expect(play.root.text()).toContain('0–15%');
      expect(play.root.text()).toContain('45%+');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
