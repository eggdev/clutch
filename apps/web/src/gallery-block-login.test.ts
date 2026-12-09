import { expect, test } from 'bun:test';

import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockLogin } from '@/src/gallery-block-login';

const Demo = Html.component({
  name: 'BlockLoginTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockLogin(h)['block-login'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(TestHost.layer())));

/** The first match: the gallery stacks the layouts in order, code first. */
const first = (locator: Locator.Locator) =>
  Locator.make('first', (root) => Locator.all(root, locator).slice(0, 1));
const button = (name: string) => first(HtmlLocator.role('button', { name }));
const field = (name: string) => first(HtmlLocator.label(name));

test('web login checks the address on the device and shows each layout', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button('Continue'));
      expect(play.root.text()).toContain('Enter your work email.');
      yield* play.fire(field('Work email'), 'input', { value: 'ada@' });
      yield* play.click(button('Continue'));
      expect(play.root.text()).toContain('Add the @ and the domain');

      expect(play.root.text()).toContain('That email and password do not match.');
      expect(play.root.text()).toContain('Our front desk stopped juggling three diaries.');
      expect(play.root.text()).toContain('Check your email');
      expect(play.root.text()).toContain('Resend in 24 s');
      expect(play.root.get(button('Create account')).attrs?.['aria-busy']).toBe('true');
    }),
  ));

test('web login checks the password and sign-up forms before sending them', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button('Sign in'));
      expect(play.root.text()).toContain('Enter your password.');
      yield* play.fire(field('Password'), 'input', { value: 'short' });
      yield* play.click(button('Sign in'));
      expect(play.root.text()).toContain('Use at least 8 characters.');
    }),
  ));
