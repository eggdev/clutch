import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockTwoFactorSetup } from '@/src/gallery-block-two-factor-setup';

const Demo = Html.component({
  name: 'BlockTwoFactorSetupTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockTwoFactorSetup(h)['block-two-factor-setup'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string) => HtmlLocator.role('button', { name });

test('web two-factor setup walks through scan, code confirmation, backup codes and completion', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Two-factor sign-in');
      expect(play.root.text()).toContain('FHLC 7Q2M WX4K RZTA');

      yield* play.click(button('Copy'));
      expect(play.root.text()).toContain('Copied');
      yield* TestClock.adjust('2000 millis');
      yield* TestHost.settle;
      expect(play.root.get(button('Copy'))).toBeDefined();

      yield* play.click(button('I added it, continue'));
      expect(play.root.text()).toContain('Enter the code from the app');

      yield* play.click(button('Confirm code'));
      expect(play.root.text()).toContain('Enter all six digits.');

      const otpInput = HtmlLocator.role('textbox', {
        name: 'Six-digit code from your authenticator app, character 1 of 6',
      });
      yield* play.fire(otpInput, 'input', { value: '482913' });
      expect(play.root.text()).toContain('Save your backup codes');

      const turnOn = button('Turn on two-factor');
      expect(play.root.get(turnOn).attrs).toHaveProperty('disabled');

      yield* play.click(HtmlLocator.role('checkbox'));
      expect(play.root.get(turnOn).attrs).not.toHaveProperty('disabled');
      yield* play.click(turnOn);

      expect(play.root.text()).toContain('Two-factor sign-in is on');
      yield* play.click(button('Start again'));
      expect(play.root.text()).toContain('Scan this code');
    }),
  ));
