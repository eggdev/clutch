import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockConnectedScatter } from '@/src/gallery-block-connected-scatter';

const Demo = Html.component({
  name: 'BlockConnectedScatterTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockConnectedScatter(h)['block-connected-scatter'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web connected scatter switches channels and toggles play/pause', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Cost of new clinics');
      expect(play.root.text()).toContain('Oct 2026');
      expect(play.root.text()).toContain('Out of target');
      expect(play.root.text()).toContain('$65,520');

      yield* play.click(HtmlLocator.role('radio', { name: 'Referrals' }));
      expect(play.root.text()).toContain('In target');
      expect(play.root.text()).toContain('$770');

      yield* play.click(HtmlLocator.role('button', { name: 'Play' }));
      expect(play.root.text()).toContain('Nov 2025');
      expect(play.root.text()).toContain('Pause');
    }),
  ));
