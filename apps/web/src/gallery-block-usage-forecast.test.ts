import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockUsageForecast } from '@/src/gallery-block-usage-forecast';

const Demo = Html.component({
  name: 'BlockUsageForecastTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockUsageForecast(h)['block-usage-forecast'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web usage forecast switches usage tabs and updates headline and cost', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Usage this billing period');
      expect(play.root.text()).toContain('Text reminders reach the budget on Nov 6.');
      expect(play.root.text()).toContain('$44.85');

      yield* play.click(HtmlLocator.role('radio', { name: 'Video' }));
      expect(play.root.text()).toContain('Video visits stay under the budget this period.');
      expect(play.root.text()).toContain('None expected');

      yield* play.click(HtmlLocator.role('radio', { name: 'Forms' }));
      expect(play.root.text()).toContain('Intake forms passed the budget on');
    }),
  ));

test('web usage forecast adjusts budget with keyboard on the budget handle', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      const handle = HtmlLocator.role('slider', { name: 'Budget' });
      expect(play.root.text()).toContain('Budget 8,000');

      yield* play.fire(handle, 'keydown', { key: 'End' });
      expect(play.root.text()).toContain('Budget 15,000');
      expect(play.root.text()).toContain('Text reminders stay under the budget this period.');
      expect(play.root.text()).toContain('None expected');
    }),
  ));
