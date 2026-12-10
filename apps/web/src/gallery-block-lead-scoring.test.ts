import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockLeadScoring } from '@/src/gallery-block-lead-scoring';

const Demo = Html.component({
  name: 'BlockLeadScoringTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockLeadScoring(h)['block-lead-scoring'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });

test('web lead scoring expands leads, sorts, and toggles rescoring', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Inbound leads');
      expect(play.root.text()).toContain('7 new this week, 3 strong fits');
      expect(play.root.text()).toContain('Pricing page twice');

      yield* play.click(button(/Tobias Grant/u));
      expect(play.root.text()).toContain('Demo booked');

      yield* play.click(button('Newest'));
      yield* play.click(button('Score'));

      yield* play.click(button('Rescore the leads'));
      expect(play.root.text()).toContain('Rescoring 7 leads');
      yield* play.click(button('Stop rescoring'));
      expect(play.root.text()).toContain('7 new this week');
    }),
  ));
