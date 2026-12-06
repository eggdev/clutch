import { expect, test } from 'bun:test';

import { chartBehavior } from '@repo/design-system/ui/cartesian-behavior';
import { cartesianScene } from '@repo/design-system/ui/cartesian-chart';
import { AreaChart } from '@repo/design-system/ui/web/area-chart';
import { TooltipChart } from '@repo/design-system/ui/web/tooltip-chart';
import { Effect, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

const Charts = Html.component({
  name: 'CartesianChartsTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div.children(
      h.section.children(AreaChart(h, { name: 'chart-area' })),
      h.section.children(TooltipChart(h, { name: 'chart-tooltip-label-custom' })),
    ),
});
const plot = (title: string) => HtmlLocator.role('application', { name: title });

test('the area card keeps the source copy order and exposes the recharts hook', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Charts, {});
        const text = play.root.text();
        const description = text.indexOf('Showing total visitors for the last 6 months');
        expect(description).toBeGreaterThan(text.indexOf('Area Chart'));
        expect(description).toBeLessThan(text.indexOf('Trending up by 5.2% this month'));
        expect(text.indexOf('Trending up by 5.2% this month')).toBeLessThan(
          text.indexOf('January - June 2024'),
        );
        // The source steps hover `.recharts-wrapper`: each plot carries it.
        const wrappers = play.root.all(Locator.className('recharts-wrapper'));
        expect(wrappers).toHaveLength(2);
      }),
    ).pipe(Effect.provide(TestHost.layer())),
  );
});

test('a tooltip chart shows the labelKey heading and walks the days by keyboard', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Charts, {});
        const chart = plot('Tooltip - Custom label');
        expect(play.root.text().match(/Trending up/gu)).toHaveLength(1);
        yield* play.fire(chart, 'focus');
        const tooltip = () => Locator.textOf(play.root.get(HtmlLocator.role('tooltip')));
        expect(tooltip()).toBe('ActivitiesRunning450Swimming300');
        yield* play.keydown(chart, 'ArrowRight');
        expect(tooltip()).toBe('ActivitiesRunning380Swimming420');
      }),
    ).pipe(Effect.provide(TestHost.layer())),
  );
});

test('grouped bars are as wide as recharts sizes them, without the bar gap', () => {
  const model = chartBehavior.init({ props: { name: 'chart-bar-multiple' } });
  const { bars } = cartesianScene('chart-bar-multiple', { ...model, elapsed: 400 });
  const [desktop, mobile] = bars;
  // A 150px band: 10% category gaps, a 4px bar gap, two 58px bars.
  expect(desktop?.width).toBe(58);
  expect(mobile?.width).toBe(58);
  expect((mobile?.x ?? 0) - (desktop?.x ?? 0)).toBe(62);
});
