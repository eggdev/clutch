import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryAdvancedSeries } from '@/src/gallery-advanced-series';

const Samples = (name: 'charts-line' | 'charts-area') =>
  Html.component({
    name: `AdvancedSeries-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryAdvancedSeries(h)[name]() });
for (const [name, initial, shuffled] of [
  ['charts-line', '900', '1007'],
  ['charts-area', '900', '941'],
] as const) {
  test(`web ${name} renders source data, inspects points, and switches datasets`, async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const play = yield* HtmlPlay.make(Samples(name), {});
          yield* play.fire(HtmlLocator.role('application'), 'focus');
          expect(play.root.text()).toContain(
            name === 'charts-line' ? 'Revenue and cost' : 'Visitors and signups',
          );
          expect(play.root.text()).toContain(initial);
          expect(Locator.textOf(play.root.get(Locator.attr('aria-pressed', 'true')))).toBe('Base');
          yield* play.click(HtmlLocator.role('button', { name: 'Shuffle' }));
          yield* play.fire(HtmlLocator.role('application'), 'focus');
          expect(play.root.text()).toContain(shuffled);
          expect(Locator.textOf(play.root.get(Locator.attr('aria-pressed', 'true')))).toBe(
            'Shuffle',
          );
        }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))) as Effect.Effect<
          void,
          unknown,
          never
        >,
      ),
    );
  });
}
