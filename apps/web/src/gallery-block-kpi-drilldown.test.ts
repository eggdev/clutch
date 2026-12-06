import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockKpiDrilldown } from '@/src/gallery-block-kpi-drilldown';

const Demo = Html.component({
  name: 'BlockKpiDrilldownTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockKpiDrilldown(h)['block-kpi-drilldown'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });

test('web kpi drilldown opens a metric detail view, switches range, and closes', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Clinic activity');
      expect(play.root.text()).toContain('5,455');
      expect(play.root.text()).toContain('966');

      yield* play.click(button(/Bookings/u));
      expect(play.root.text()).toContain('Bookings by clinic');
      expect(play.root.text()).toContain('Harbour Street');

      yield* play.click(button('7 days'));
      expect(play.root.text()).toContain('Oct 25 to Oct 31');

      yield* play.click(button('Close'));
      expect(play.root.text()).not.toContain('Bookings by clinic');
    }),
  ));
