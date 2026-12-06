import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockLogin } from '@/src/gallery-block-login';

const Inner = Native.component({
  name: 'NativeLoginInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockLogin(h)['block-login'](),
});

const Root = Native.component({
  name: 'NativeLoginTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']) === label),
  );

test('native login validates email, continues to code step, and switches layouts', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Sign in to Fernhill');

      yield* play.fire(labelled('Continue'), 'press');
      expect(play.root.text()).toContain('Enter your work email.');

      const emailInput = Locator.make('email-input', (root) =>
        Locator.elements(root).filter((n) => n.props?.['placeholder'] === 'name@yourclinic.org'),
      );
      yield* play.fire(emailInput, 'input', { value: 'ada@fernhill.org' });
      yield* play.fire(labelled('Continue'), 'press');
      expect(play.root.text()).toContain('Check your email');
      expect(play.root.text()).toContain('ada@fernhill.org');

      yield* play.fire(Locator.text('Centred'), 'press');
      expect(play.root.text()).toContain('Welcome back');

      yield* play.fire(Locator.text('Sign up'), 'press');
      expect(play.root.text()).toContain('Create your Fernhill account');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
