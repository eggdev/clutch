import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryOnboarding } from '@/src/gallery-onboarding';

const Root = Html.component({
  name: 'OnboardingTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryOnboarding(h)['ix-onboarding-stepper-dots'](),
});

const MainRoot = Html.component({
  name: 'OnboardingMainTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryOnboarding(h)['ix-onboarding-stepper'](),
});

test('web dots onboarding controls move Back, Next, and Last', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Root, {});
        expect(play.root.text()).toContain('Step 1 of 5');
        yield* play.click(HtmlLocator.role('button', { name: 'Next' }));
        expect(play.root.text()).toContain('Step 2 of 5');
        yield* play.click(HtmlLocator.role('button', { name: 'Back' }));
        expect(play.root.text()).toContain('Step 1 of 5');
        yield* play.click(HtmlLocator.role('button', { name: 'Last' }));
        expect(play.root.text()).toContain('Step 5 of 5');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});

test('web onboarding stepper Next and Back change the active step', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(MainRoot, {});
        expect(play.root.text()).toContain('Welcome aboard');
        yield* play.click(HtmlLocator.role('button', { name: 'Next step' }));
        expect(play.root.text()).toContain('Invite your team');
        yield* play.click(HtmlLocator.role('button', { name: 'Previous step' }));
        expect(play.root.text()).toContain('Welcome aboard');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});
