import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryStatCard } from '@/src/gallery-stat-card';

const Samples = Html.component({
  name: 'StatCardGallerySamples',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryStatCard(h)['stat-card'](),
});

test('web stat card gallery renders all three original examples', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Samples, {});
        for (const text of [
          'Total revenue',
          '$45,231.89',
          '+20.1%',
          'from last month',
          'Active residents',
          '2350',
          '-3.2%',
          'since last week',
          'Occupancy',
          '94%',
          '0.0%',
        ]) {
          expect(Locator.textOf(play.root.get(Locator.text(text)))).toBe(text);
        }
      }).pipe(Effect.scoped, Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});
