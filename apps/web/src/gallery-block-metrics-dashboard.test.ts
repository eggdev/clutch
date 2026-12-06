import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockMetricsDashboard } from '@/src/gallery-block-metrics-dashboard';

const Demo = Html.component({
  name: 'BlockMetricsDashboardTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMetricsDashboard(h)['block-metrics-dashboard'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web metrics dashboard switches metric, range, and comparison toggle', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Fernhill clinics');
      expect(play.root.text()).toContain('Bookings by day');
      expect(play.root.text()).toContain('Busiest clinics');
      expect(play.root.text()).toContain('Harbour Street');

      yield* play.click(HtmlLocator.role('button', { name: /New patients/u }));
      expect(play.root.text()).toContain('New patients by day');

      yield* play.click(HtmlLocator.role('radio', { name: '7 days' }));
      expect(play.root.text()).toContain('Compare with the 7 days before');

      yield* play.click(HtmlLocator.role('switch', { name: 'Compare with the 7 days before' }));
      expect(
        play.root.get(HtmlLocator.role('switch', { name: 'Compare with the 7 days before' }))
          .attrs?.['aria-checked'],
      ).toBe('false');
    }),
  ));
