import { expect, test } from 'bun:test';

import { RadarChart } from '@repo/design-system/ui/web/radar-chart';
import { Schema, Effect, Layer } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

const Root = Html.component({
  name: 'RadarChartTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => RadarChart(h, { name: 'chart-radar-icons' }),
});

test('web radar charts render their responsive SVG plot, labels, series and icon legend', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Root, {});
        yield* play
          .expect(
            Locator.make('radar svg', (root) =>
              Locator.elements(root).filter(
                (node) => node.tag === 'svg' && node.attrs?.['viewBox'] === '0 0 250 250',
              ),
            ),
          )
          .toExist();
        expect(
          Locator.elements(play.root.container).some(
            (node) => node.tag === 'path' && node.attrs?.['fill'] === 'var(--chart-1)',
          ),
        ).toBe(true);
        expect(
          Locator.elements(play.root.container).some(
            (node) => node.tag === 'svg' && node.attrs?.['viewBox'] === '0 0 24 24',
          ),
        ).toBe(true);
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  );
});
