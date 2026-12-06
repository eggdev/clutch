import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockCohortRetention } from '@/src/gallery-block-cohort-retention';

const Demo = Html.component({
  name: 'BlockCohortRetentionTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockCohortRetention(h)['block-cohort-retention'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web cohort retention switches segments and toggles between heatmap and curves', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Clinic retention');
      expect(play.root.text()).toContain(
        'May 2026 signups hold best: 73.5% still book after three months.',
      );
      expect(play.root.text()).toContain('80.9%');

      yield* play.click(HtmlLocator.role('radio', { name: 'Self-serve' }));
      expect(play.root.text()).toContain('77.3%');

      yield* play.click(HtmlLocator.role('radio', { name: 'Curves' }));
      expect(play.root.text()).toContain('Months since signup');
      expect(play.root.get(HtmlLocator.role('application'))).toBeDefined();
    }),
  ));
