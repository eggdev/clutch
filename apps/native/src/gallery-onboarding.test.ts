import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryOnboarding } from '@/src/gallery-onboarding';

const Sample = Native.component({
  name: 'OnboardingNativeTest',
  model: Schema.Null,
  message: Schema.Never,
  reads: nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryOnboarding(h)['ix-onboarding-stepper-dots'](),
});
const MainSample = Native.component({
  name: 'OnboardingNativeMainTest',
  model: Schema.Null,
  message: Schema.Never,
  reads: nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryOnboarding(h)['ix-onboarding-stepper'](),
});
const Root = Native.component({
  name: 'OnboardingNativeRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => Sample(h, {}) }),
});
const MainRoot = Native.component({
  name: 'OnboardingNativeMainRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => MainSample(h, {}) }),
});
const accessible = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

test('native dots onboarding controls move Back, Next, and Last', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Account');
      yield* play.fire(Locator.text('Next'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Profile');
      yield* play.fire(accessible('Back'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Account');
      yield* play.fire(accessible('Last'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Launch');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native onboarding stepper Next and Back change the active step', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(MainRoot, {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Welcome aboard');
      yield* play.fire(Locator.text('Next step'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Invite your team');
      yield* play.fire(accessible('Onboarding progress'), 'accessibilityAction', {
        actionName: 'decrement',
      });
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Welcome aboard');
      yield* play.fire(accessible('Onboarding progress'), 'accessibilityAction', {
        actionName: 'increment',
      });
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Invite your team');
      yield* play.fire(Locator.text('Previous step'), 'press', {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Welcome aboard');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
