import { expect, test } from 'bun:test';

import { tooltipExamples } from '@repo/application/ui/gallery-bar-charts';
import { AreaChart } from '@repo/design-system/ui/web/area-chart';
import { BarChart } from '@repo/design-system/ui/web/bar-chart';
import { Effect, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBarCharts } from '@/src/gallery-bar-charts';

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
      h.section.children(
        BarChart(h, { key: 'tooltip', ...tooltipExamples['chart-tooltip-label-custom'] }),
      ),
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
        // The source steps hover `.recharts-wrapper`: the area plot carries it.
        const wrappers = play.root.all(Locator.className('recharts-wrapper'));
        expect(wrappers).toHaveLength(1);
      }),
    ).pipe(Effect.provide(TestHost.layer())),
  );
});

test('a stacked bar chart shows its fixed tooltip heading and walks the days by keyboard', async () => {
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
        // A screen reader reads the rows as a table.
        const table = Locator.textOf(play.root.get(HtmlLocator.role('table')));
        expect(table).toContain('CategoryRunningSwimming2024-07-15450300');
      }),
    ).pipe(Effect.provide(TestHost.layer())),
  );
});

const States = Html.component({
  name: 'BarStatesTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBarCharts(h)['chart-bar-states'](),
});

test('loading, error and empty each say what they are and draw no plot', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(States, {});
        expect(play.root.all(HtmlLocator.role('application'))).toHaveLength(0);
        expect(play.root.get(HtmlLocator.role('status', { name: 'Loading chart' }))).toBeDefined();
        expect(Locator.textOf(play.root.get(HtmlLocator.role('alert')))).toBe(
          'The visitor counts did not load.Retry',
        );
        expect(play.root.text()).toContain('No visitors in these months');
        // The caller answers Retry with the data, and the plot replaces the error.
        yield* play.click(HtmlLocator.role('button', { name: 'Retry' }));
        expect(play.root.all(HtmlLocator.role('alert'))).toHaveLength(0);
        expect(play.root.all(HtmlLocator.role('application'))).toHaveLength(1);
      }),
    ).pipe(Effect.provide(TestHost.layer())),
  );
});

const Picker = Html.component({
  name: 'BarPickerTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBarCharts(h)['chart-bar-interactive'](),
});

test('the caller picks the series and owns the hovered day', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Picker, {});
        const mobile = HtmlLocator.role('button', { name: 'Mobile 18,051' });
        expect(play.root.get(mobile).attrs?.['aria-pressed']).toBe('false');
        yield* play.click(mobile);
        expect(play.root.get(mobile).attrs?.['aria-pressed']).toBe('true');
        const chart = plot('Bar Chart - Interactive');
        // The hover goes out as an event and comes back as `hoveredIndex`.
        yield* play.fire(chart, 'focus');
        yield* play.keydown(chart, 'ArrowRight');
        const tooltip = Locator.textOf(play.root.get(HtmlLocator.role('tooltip')));
        expect(tooltip).toBe('Apr 2Mobile169');
      }),
    ).pipe(Effect.provide(TestHost.layer())),
  );
});
