import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { RadialChart } from '@repo/design-system/ui/native/radial-chart';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const Interactive = Native.component({
  name: 'NativeRadialInteraction',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    NativeThemeProvider(h, {
      view: () =>
        h.view.children(
          RadialChart(h, { name: 'chart-radial-grid' }),
          RadialChart(h, { name: 'chart-radial-shape' }),
        ),
    }),
});
const Root = Native.component({
  name: 'NativeRadialInteractionRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => Interactive(h, {}) }),
});
const byLabel = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

test('native radial tooltip responds to accessibility actions and tap; static variants are not interactive', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const device = yield* TestDevice.TestDevice;
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      const plot = byLabel('Radial Chart - Grid');
      yield* play.fire(plot, 'accessibilityAction', { actionName: 'increment' });
      expect(play.root.get(plot).props?.['accessibilityValue']).toEqual({ text: 'Chrome: 275' });
      yield* play.expect(Locator.text('Chrome: 275')).toExist();

      const node = play.root.get(plot);
      device.setMeasure((measured) =>
        measured === node ? { x: 40, y: 100, width: 250, height: 250 } : undefined,
      );
      yield* play.fire(plot, 'press', { x: 202, y: 278 });
      yield* TestHost.settle;
      expect(play.root.get(plot).props?.['accessibilityValue']).toEqual({ text: 'Safari: 200' });
      yield* play.expect(Locator.text('Safari: 200')).toExist();

      expect(
        Locator.elements(play.root.container).some(
          (item) =>
            item.props?.['accessibilityLabel'] === 'Radial Chart - Shape' &&
            item.props?.['accessibilityRole'] === 'adjustable',
        ),
      ).toBe(false);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
