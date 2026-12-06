import { expect, test } from 'bun:test';

import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockJourneyFlow } from '@/src/gallery-block-journey-flow';

const Demo = Html.component({
  name: 'BlockJourneyFlowTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockJourneyFlow(h)['block-journey-flow'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(TestHost.layer())));

test('web journey flow switches channels and pins a node trace', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Booking journey');
      expect(play.root.text()).toContain('8,000');
      expect(play.root.text()).toContain('3,030');

      yield* play.click(HtmlLocator.role('radio', { name: 'Search' }));
      expect(play.root.text()).toContain('4,200');
      expect(play.root.text()).toContain('1,722');

      yield* play.click(HtmlLocator.role('option', { name: /^Visited:/u }));
      expect(play.root.text()).toContain('Visited: 8,000 people from all channels.');
    }),
  ));
