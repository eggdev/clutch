import { expect, test } from 'bun:test';

import { BlockModelArena } from '@repo/design-system/ui/web/block-model-arena';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockModelArena } from '@/src/gallery-block-model-arena';

const Demo = Html.component({
  name: 'BlockModelArenaTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockModelArena(h)['block-model-arena'](),
});

const FastDemo = Html.component({
  name: 'BlockModelArenaFastTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => BlockModelArena(h, { key: 'model-arena-fast', wordMs: 10 }),
});

const run = <A>(
  body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost | TestClock.TestClock>,
) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

test('web model arena renders leaderboard and switches presets', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Model arena');
      expect(play.root.text()).toContain('Hidden model');
      expect(play.root.text()).toContain('Run a prompt to see this answer.');

      yield* play.click(HtmlLocator.role('button', { name: 'Explain a fee' }));
      expect(play.root.text()).toContain('Explain a fee');
    }),
  ));

test('web model arena runs prompt, reveals models on vote, and starts next round', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(FastDemo, {});
      yield* play.click(HtmlLocator.role('button', { name: 'Run' }));
      yield* TestClock.adjust('2 seconds');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Done');

      yield* play.click(HtmlLocator.role('button', { name: 'A is better' }));
      expect(play.root.text()).toContain('You picked Juniper 3.');
      expect(play.root.text()).toContain('Next round');

      yield* play.click(HtmlLocator.role('button', { name: 'Next round' }));
      expect(play.root.text()).toContain('Run a prompt to see this answer.');
    }),
  ));
