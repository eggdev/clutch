import { expect, test } from 'bun:test';

import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockSmallMultiples } from '@/src/gallery-block-small-multiples';

const Demo = Html.component({
  name: 'BlockSmallMultiplesTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSmallMultiples(h)['block-small-multiples'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(TestHost.layer())));

test('web small multiples sorts, toggles scale and flat dimming, and steps weeks', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Bookings by clinic');
      expect(play.root.text()).toContain('Latest week Oct 26');
      expect(play.root.text()).toContain('Total2,270');

      yield* play.click(HtmlLocator.role('radio', { name: 'Shared scale' }));
      expect(play.root.text()).toContain('594');

      yield* play.click(HtmlLocator.role('radio', { name: 'Name' }));
      expect(play.root.text()).toContain('Castle Hill');

      yield* play.keydown(
        HtmlLocator.role('application', {
          name: 'Weekly bookings at eight clinics. Use the arrow keys to move a week in every chart.',
        }),
        'ArrowLeft',
      );
      expect(play.root.text()).toContain('Week of Oct 19');
    }),
  ));
