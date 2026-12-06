import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockKpiDrilldown } from '@/src/gallery-block-kpi-drilldown';

const Inner = Native.component({
  name: 'NativeKpiDrilldownInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockKpiDrilldown(h)['block-kpi-drilldown'](),
});

const Root = Native.component({
  name: 'NativeKpiDrilldownTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).includes(label)),
  );

test('native kpi drilldown opens a metric detail view, switches range, and closes', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Clinic activity');
      expect(play.root.text()).toContain('5,455');

      yield* play.fire(labelled('Bookings:'), 'press');
      expect(play.root.text()).toContain('Bookings by clinic');
      expect(play.root.text()).toContain('Harbour Street');

      yield* play.fire(labelled('7 days'), 'press');
      expect(play.root.text()).toContain('Oct 25 to Oct 31');

      yield* play.fire(labelled('Close'), 'press');
      expect(play.root.text()).not.toContain('Bookings by clinic');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
