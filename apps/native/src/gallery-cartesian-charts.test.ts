import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { AreaChart } from '@repo/design-system/ui/native/area-chart';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { TooltipChart } from '@repo/design-system/ui/native/tooltip-chart';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const Charts = Native.component({
  name: 'CartesianChartsTest',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.view.children(
      AreaChart(h, { name: 'chart-area' }),
      TooltipChart(h, { name: 'chart-tooltip-label-custom' }),
    ),
});
const Root = Native.component({
  name: 'CartesianChartsTestRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => Charts(h, {}) }),
});
const byLabel = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === label),
  );
// The text of every leaf element, in document order.
const texts = (root: Parameters<typeof Locator.elements>[0]) =>
  Locator.elements(root)
    .filter((n) => Locator.elements(n).length === 1)
    .map((n) => Locator.textOf(n))
    .filter((t) => t !== '');
test('the area card puts the source description in the header and the date range in the footer', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Area Chart')).toExist();
      const order = texts(play.root.container);
      const description = order.indexOf('Showing total visitors for the last 6 months');
      const trend = order.indexOf('Trending up by 5.2% this month');
      const note = order.indexOf('January - June 2024');
      expect(description).toBeGreaterThanOrEqual(0);
      expect(description).toBeLessThan(trend);
      expect(trend).toBeLessThan(note);
      // The area edge keeps the SVG default 1px stroke of the source Area.
      const edges = Locator.elements(play.root.container).filter(
        (n) => n.tag === 'chartPath' && n.props?.['stroke'] === '#5e6ad2',
      );
      expect(edges.map((n) => n.props?.['strokeWidth'])).toEqual([1]);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('a tooltip chart draws stacked bars without a footer and reports the touched day', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const device = yield* TestDevice.TestDevice;
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Tooltip with custom label from chartConfig.')).toExist();
      // Only the area card has a trend footer.
      expect(
        texts(play.root.container).filter((t) => t === 'Trending up by 5.2% this month'),
      ).toHaveLength(1);
      const plot = byLabel('Tooltip - Custom label');
      device.setMeasure(() => ({ x: 0, y: 0, width: 910, height: 512 }));
      yield* play.fire(plot, 'press', { x: 80, y: 300 });
      yield* TestHost.settle;
      expect(play.root.get(plot).props?.['accessibilityValue']).toEqual({
        text: '2024-07-15, Running: 450, Swimming: 300',
      });
      // The `labelKey` heading replaces the date in the tooltip.
      yield* play.expect(Locator.text('Activities')).toExist();
      yield* play.expect(Locator.text('450')).toExist();
      yield* play.fire(plot, 'accessibilityAction', { actionName: 'increment' });
      expect(play.root.get(plot).props?.['accessibilityValue']).toEqual({
        text: '2024-07-16, Running: 380, Swimming: 420',
      });
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
