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

test('web stat card gallery renders the examples, spoken trends, a loading and a failed card', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Samples, {});
        // Each of these is the whole text of its own node.
        for (const text of [
          'Total revenue',
          '$45,231.89',
          'from last month',
          'Active residents',
          '2,350',
          'since last week',
          'Occupancy',
          '94%',
          'Could not load',
        ]) {
          expect(Locator.textOf(play.root.get(Locator.text(text)))).toBe(text);
        }
        // A change pill also carries its spoken trend word.
        for (const text of ['+20.1%', '-3.2%', '0.0%']) {
          expect(play.root.text()).toContain(text);
        }
        expect(play.root.text()).toContain('Up +20.1%');
        expect(play.root.text()).toContain('Down -3.2%');
        expect(play.root.all(Locator.attr('aria-busy', 'true'))).toHaveLength(1);
      }).pipe(Effect.scoped, Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});
