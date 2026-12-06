import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockAccountHealth } from '@/src/gallery-block-account-health';

const Demo = Html.component({
  name: 'BlockAccountHealthTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAccountHealth(h)['block-account-health'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string) => HtmlLocator.role('button', { name });

test('web account health opens on 30 days and the picker changes every figure', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Calder and Wren Physiotherapy');
      expect(play.root.text()).toContain('Renews Dec 12, 42 days left');
      expect(play.root.text()).toContain('Down 4 points in 30 days');
      expect(play.root.text()).toContain('Down12.6%');
      expect(play.root.text()).not.toContain('Down26.2%');

      yield* play.click(HtmlLocator.role('radio', { name: '90 days' }));
      expect(play.root.text()).toContain('Down 9 points in 90 days');
      expect(play.root.text()).toContain('Down26.2%');
      expect(play.root.text()).toContain('Up200.0%');
      expect(play.root.text()).not.toContain('Down12.6%');
    }),
  ));

test('web account health writes a new summary after a wait and ignores a second press', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Bookings fell 26.2% in 90 days');

      yield* play.click(button('Write again'));
      expect(play.root.text()).toContain('Writing a new summary');
      expect(play.root.get(button('Writing')).attrs).toHaveProperty('disabled');
      expect(play.root.text()).toContain('Bookings fell 26.2% in 90 days');

      yield* TestClock.adjust('1100 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Staff sign-ins are down 26.3%');
      expect(play.root.text()).not.toContain('Writing a new summary');
      expect(play.root.get(button('Write again'))).toBeDefined();
    }),
  ));

test('web account health files the next step as a task', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Call Tomas Lindqvist by Nov 14');
      yield* play.click(button('Add to my tasks'));
      expect(play.root.get(button('Added to my tasks')).attrs).toHaveProperty('disabled');
    }),
  ));
