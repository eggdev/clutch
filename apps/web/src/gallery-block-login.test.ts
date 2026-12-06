import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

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
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });
const tab = (name: string) => HtmlLocator.role('tab', { name });

test('web login validates email, continues to code step, and signs in with passkey', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Sign in to Fernhill');

      yield* play.click(button('Continue'));
      expect(play.root.text()).toContain('Enter your work email.');

      yield* play.fire(HtmlLocator.label('Work email'), 'input', { value: 'ada@fernhill.org' });
      yield* play.click(button('Continue'));
      expect(play.root.text()).toContain('Check your email');
      expect(play.root.text()).toContain('ada@fernhill.org');

      yield* play.click(button('Use a different email'));
      yield* play.click(button('Sign in with a passkey'));
      expect(play.root.text()).toContain('You are signed in');
      expect(play.root.text()).toContain('Signed in with your passkey');

      yield* play.click(button('Start again'));
      expect(play.root.text()).toContain('Sign in to Fernhill');
    }),
  ));

test('web login switches layouts to Centred and Sign up', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(tab('Centred'));
      expect(play.root.text()).toContain('Welcome back');

      yield* play.click(button('Sign in'));
      expect(play.root.text()).toContain('Enter your password.');

      yield* play.click(tab('Sign up'));
      expect(play.root.text()).toContain('Create your Fernhill account');
      yield* play.click(button('Create account'));
      expect(play.root.text()).toContain('Enter your name.');
    }),
  ));
