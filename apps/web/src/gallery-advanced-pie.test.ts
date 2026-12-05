import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryAdvancedPie } from '@/src/gallery-advanced-pie';

const Samples = (name: 'charts-pie' | 'charts-pie-center') =>
  Html.component({
    name: `AdvancedPieGallery-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryAdvancedPie(h)[name](),
  });

for (const [name, label, initial, after] of [
  ['charts-pie', 'Chrome', '420', '250'],
  ['charts-pie-center', 'Rent', '620', '380'],
] as const) {
  test(`web ${name} renders and updates legend values on shuffle`, async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const play = yield* HtmlPlay.make(Samples(name), {});
          expect(play.root.get(Locator.text(label))).toBeDefined();
          expect(play.root.get(Locator.text(initial))).toBeDefined();
          if (name === 'charts-pie-center') {
            for (const text of ['$1080', 'Revenue', 'Collected', '1080 USD']) {
              yield* play.expect(Locator.text(text)).toExist();
            }
            yield* play.click(HtmlLocator.role('img', { name: 'Rent: 620' }));
            yield* play.expect(Locator.text('$620')).toExist();
          }
          yield* play.click(HtmlLocator.role('button', { name: 'Shuffle' }));
          yield* play.expect(Locator.text(label)).toExist();
          expect(play.root.get(Locator.text(after))).toBeDefined();
          if (name === 'charts-pie-center') {
            yield* play.expect(Locator.text('1080 USD')).toExist();
          }
          expect(() => play.root.get(Locator.text(initial))).toThrow();
        }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
      ),
    );
  });
}
