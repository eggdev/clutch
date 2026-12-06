import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockMetricsDashboard } from '@/src/gallery-block-metrics-dashboard';

const Inner = Native.component({
  name: 'NativeMetricsDashboardInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMetricsDashboard(h)['block-metrics-dashboard'](),
});

const Root = Native.component({
  name: 'NativeMetricsDashboardTest',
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

test('native metrics dashboard switches metric and range', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Fernhill clinics');
      expect(play.root.text()).toContain('Bookings by day');
      expect(play.root.text()).toContain('Harbour Street');

      yield* play.fire(labelled('New patients:'), 'press');
      expect(play.root.text()).toContain('New patients by day');

      yield* play.fire(labelled('7 days'), 'press');
      expect(play.root.text()).toContain('Compare with the 7 days before');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
