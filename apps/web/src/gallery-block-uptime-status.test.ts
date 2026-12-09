import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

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
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const first = (locator: Locator.Locator) =>
  Locator.make(`first ${locator.description}`, (root) => locator.all(root).slice(0, 1));
const button = (name: string | RegExp) => first(HtmlLocator.role('button', { name }));
const wait = (ms: number) =>
  Effect.gen(function* () {
    yield* TestClock.adjust(`${ms} millis`);
    yield* TestHost.settle;
  });

test('web uptime status takes a simulated outage from its data and back', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('All 5 services good');
      expect(play.root.text()).toContain('Booking page averaged');

      yield* play.click(button('Simulate incident'));
      yield* wait(300);
      expect(play.root.text()).toContain('Reminders at risk');
      expect(play.root.text()).toContain('Simulated outage');
      expect(play.root.text()).toContain('Reminders averaged');
      expect(play.root.text()).toContain('99.89');

      yield* play.click(button('End simulation'));
      yield* wait(300);
      expect(play.root.text()).toContain('All 5 services good');
      expect(play.root.text()).not.toContain('Simulated outage');
    }),
  ));

test('web uptime status opens incident details, shows service in chart, and returns to list', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button(/Reminder texts sent late/u));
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

test('web uptime status shows loading, an error that retries and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('Could not load the status. Try again.');
      expect(play.root.text()).toContain('No services yet');

      yield* play.click(HtmlLocator.role('button', { name: 'Retry' }));
      yield* wait(700);
      expect(play.root.all(HtmlLocator.role('radiogroup')).length).toBe(2);
    }),
  ));
