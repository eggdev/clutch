import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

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
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string) => HtmlLocator.role('button', { name });
const emailInput = HtmlLocator.role('textbox', { name: 'Work email' });

const wait = (ms: number) =>
  Effect.gen(function* () {
    yield* TestClock.adjust(`${ms} millis`);
    yield* TestHost.settle;
  });

test('web magic link checks the address, sends the link and counts the resend wait down', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button('Email me a sign-in link'));
      expect(play.root.text()).toContain('Enter your work email.');

      yield* play.type(emailInput, 'alex@gmial.com');
      yield* play.click(button('Email me a sign-in link'));
      expect(play.root.text()).toContain('Did you mean');
      yield* play.click(button('alex@gmail.com'));
      yield* play.click(button('Email me a sign-in link'));
      expect(play.root.get(button('Email me a sign-in link')).attrs?.['aria-busy']).toBe('true');
      yield* wait(600);
      expect(play.root.text()).toContain('Check your inbox');
      expect(play.root.text()).toContain('alex@gmail.com');
      expect(play.root.text()).toContain('Resend in 30 s');
      yield* wait(1000);
      expect(play.root.text()).toContain('Resend in 29 s');

      yield* play.click(button('Use a different email'));
      expect(play.root.text()).toContain('Sign in without a password');
    }),
  ));

test('web magic link shows the server refusal and signs in with a work account', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.type(emailInput, 'ada@example.com');
      yield* play.click(button('Email me a sign-in link'));
      yield* wait(600);
      // The server's refusal is an alert with its icon and its next step.
      const refusal = play.root
        .all(HtmlLocator.role('alert'))
        .find((node) => Locator.textOf(node).includes('We have no account for that address.'));
      expect(
        refusal !== undefined && Locator.elements(refusal).some((node) => node.tag === 'svg'),
      ).toBe(true);

      yield* play.click(button('Continue with work account'));
      yield* wait(600);
      expect(play.root.text()).toContain('You are signed in');
    }),
  ));
