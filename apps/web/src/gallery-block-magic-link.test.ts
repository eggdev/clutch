import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockMagicLink } from '@/src/gallery-block-magic-link';

const Demo = Html.component({
  name: 'BlockMagicLinkTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMagicLink(h)['block-magic-link'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });
const emailInput = HtmlLocator.role('textbox', { name: 'Work email' });

test('web magic link validates email, suggests domain fix, sends link, and switches back', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Sign in without a password');

      yield* play.click(button('Email me a sign-in link'));
      expect(play.root.text()).toContain('Enter your work email.');

      yield* play.type(emailInput, 'alex@gmial.com');
      yield* play.click(button('Email me a sign-in link'));
      expect(play.root.text()).toContain('Did you mean');
      expect(play.root.text()).toContain('alex@gmail.com');

      yield* play.click(button('alex@gmail.com'));
      yield* play.click(button('Email me a sign-in link'));
      expect(play.root.text()).toContain('Check your inbox');
      expect(play.root.text()).toContain('alex@gmail.com');

      yield* play.click(button('Copy the subject'));
      expect(play.root.text()).toContain('Copied');

      yield* play.click(button('Use a different email'));
      expect(play.root.text()).toContain('Sign in without a password');
    }),
  ));

test('web magic link signs in with work account and restarts', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button('Continue with work account'));
      expect(play.root.text()).toContain('You are signed in');
      expect(play.root.text()).toContain('your work account');

      yield* play.click(button('Start again'));
      expect(play.root.text()).toContain('Sign in without a password');
    }),
  ));
