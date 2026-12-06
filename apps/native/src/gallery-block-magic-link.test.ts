import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockMagicLink } from '@/src/gallery-block-magic-link';

const Inner = Native.component({
  name: 'NativeMagicLinkInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMagicLink(h)['block-magic-link'](),
});

const Root = Native.component({
  name: 'NativeMagicLinkTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );

test('native magic link validates, suggests, sends, and resets', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Sign in without a password');

      yield* play.fire(labelled('Email me a sign-in link'), 'press');
      expect(play.root.text()).toContain('Enter your work email.');

      yield* play.fire(labelled('Work email'), 'input', { value: 'alex@gmial.com' });
      yield* play.fire(labelled('Email me a sign-in link'), 'press');
      expect(play.root.text()).toContain('alex@gmail.com');

      yield* play.fire(labelled('alex@gmail.com'), 'press');
      yield* play.fire(labelled('Email me a sign-in link'), 'press');
      expect(play.root.text()).toContain('Check your inbox');

      yield* play.fire(labelled('Use a different email'), 'press');
      expect(play.root.text()).toContain('Sign in without a password');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
