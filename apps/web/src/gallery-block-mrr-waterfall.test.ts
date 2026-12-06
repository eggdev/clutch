import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockMrrWaterfall } from '@/src/gallery-block-mrr-waterfall';

const Demo = Html.component({
  name: 'BlockMrrWaterfallTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMrrWaterfall(h)['block-mrr-waterfall'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web mrr waterfall switches period, unit, and selected bar', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Revenue bridge');
      expect(play.root.text()).toContain('Recurring revenue, September 2026');
      expect(play.root.text()).toContain('New accounts');
      expect(play.root.text()).toContain('Calder Physio');

      yield* play.click(HtmlLocator.role('button', { name: /^Upgrades:/u }));
      expect(play.root.text()).toContain('Accounts that upgraded');
      expect(play.root.text()).toContain('Hollin Dental');

      yield* play.click(HtmlLocator.role('radio', { name: 'Q3' }));
      expect(play.root.text()).toContain('Recurring revenue, the third quarter of 2026');

      yield* play.click(HtmlLocator.role('radio', { name: 'Percent' }));
      expect(play.root.text()).toContain('%');
    }),
  ));
