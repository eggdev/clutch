import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockUptimeStatus } from '@/src/gallery-block-uptime-status';

const Demo = Html.component({
  name: 'BlockUptimeStatusTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockUptimeStatus(h)['block-uptime-status'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });

test('web uptime status switches services and toggles outage simulation', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('All 5 services good');
      expect(play.root.text()).toContain('Booking page averaged');

      yield* play.click(button('Simulate incident'));
      expect(play.root.text()).toContain('Reminders at risk');
      expect(play.root.text()).toContain('Simulated outage');
      expect(play.root.text()).toContain('Reminders averaged');
      expect(play.root.text()).toContain('99.89');

      yield* play.click(button('End simulation'));
      expect(play.root.text()).toContain('All 5 services good');
      expect(play.root.text()).not.toContain('Simulated outage');
    }),
  ));

test('web uptime status opens incident details, shows service in chart, and returns to list', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(HtmlLocator.role('button', { name: /Reminder texts sent late/u }));
      expect(play.root.text()).toContain(
        'Appointment reminders left the queue up to 47 minutes late.',
      );
      expect(play.root.text()).toContain('08:27');

      yield* play.click(button('Show Reminders in the chart'));
      expect(play.root.text()).toContain('Reminders averaged');

      yield* play.click(button('All incidents'));
      expect(play.root.text()).toContain('Booking page slow to load');
    }),
  ));
