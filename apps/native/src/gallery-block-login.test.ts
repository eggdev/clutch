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

/** The first match: the gallery stacks the layouts in order, code first. */
const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root)
      .filter((n) => String(n.props?.['accessibilityLabel']) === label)
      .slice(0, 1),
  );
const input = (placeholder: string) =>
  Locator.make(placeholder, (root) =>
    Locator.elements(root)
      .filter((n) => n.props?.['placeholder'] === placeholder)
      .slice(0, 1),
  );

test('native login checks the address on the device and shows each layout', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Welcome back');
      expect(play.root.text()).toContain(
        'That email and password do not match. Check them and try again.',
      );
      expect(play.root.text()).toContain('Check your email');
      expect(play.root.text()).toContain('Resend in 24 s');
      expect(play.root.text()).toContain('Create your account');

      yield* play.fire(labelled('Continue'), 'press');
      expect(play.root.text()).toContain('Enter your work email.');
      yield* play.fire(input('name@example.com'), 'input', { value: 'ada@' });
      yield* play.fire(labelled('Continue'), 'press');
      expect(play.root.text()).toContain('Add the @ and the domain');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
