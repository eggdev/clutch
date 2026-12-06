import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockTwoFactorSetup } from '@/src/gallery-block-two-factor-setup';

const Inner = Native.component({
  name: 'NativeTwoFactorSetupInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockTwoFactorSetup(h)['block-two-factor-setup'](),
});

const Root = Native.component({
  name: 'NativeTwoFactorSetupTest',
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

test('native two-factor setup walks through scan, code verification and backup codes', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Two-factor sign-in');
      expect(play.root.text()).toContain('FHLC 7Q2M WX4K RZTA');

      yield* play.fire(labelled('Copy'), 'press');
      expect(play.root.text()).toContain('Copied');
      yield* TestClock.adjust('2000 millis');
      yield* TestHost.settle;

      yield* play.fire(labelled('I added it, continue'), 'press');
      expect(play.root.text()).toContain('Enter the code from the app');

      const otpInput = Locator.make('otp', (root) =>
        Locator.elements(root).filter((n) => n.tag === 'input'),
      );
      yield* play.fire(otpInput, 'input', { value: '482913' });
      expect(play.root.text()).toContain('Save your backup codes');

      yield* play.fire(labelled('I saved these codes somewhere safe'), 'press');
      yield* play.fire(labelled('Turn on two-factor'), 'press');
      expect(play.root.text()).toContain('Two-factor sign-in is on');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
