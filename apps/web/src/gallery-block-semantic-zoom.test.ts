import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockSemanticZoom } from '@/src/gallery-block-semantic-zoom';

const Demo = Html.component({
  name: 'BlockSemanticZoomTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSemanticZoom(h)['block-semantic-zoom'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string) => HtmlLocator.role('button', { name });

test('web semantic zoom renders map, breadcrumbs, and tour controls', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Fernhill at every scale');
      expect(play.root.text()).toContain('5 teams, 17 projects and 83 tasks on one map.');
      expect(play.root.text()).toContain('Booking');
      expect(play.root.text()).toContain('1.0x');

      yield* play.click(button('Take the tour'));
      expect(play.root.get(button('Stop tour'))).toBeDefined();
      expect(play.root.text()).toContain('Platform');
    }),
  ));
