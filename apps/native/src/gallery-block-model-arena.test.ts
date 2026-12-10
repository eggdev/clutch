import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { BlockModelArena } from '@repo/design-system/ui/native/block-model-arena';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockModelArena } from '@/src/gallery-block-model-arena';

const Inner = Native.component({
  name: 'NativeModelArenaInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockModelArena(h)['block-model-arena'](),
});

const FastInner = Native.component({
  name: 'NativeModelArenaFastInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => BlockModelArena(h, { key: 'model-arena-fast', wordMs: 10 }),
});

const wrap = (inner: typeof Inner | typeof FastInner) =>
  Native.component({
    name: 'NativeModelArenaTest',
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => NativeThemeProvider(h, { view: () => inner(h, {}) }),
  });

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );

test('native model arena renders leaderboard and runs prompt to vote', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(wrap(Inner), {});
      expect(play.root.text()).toContain('Model arena');
      expect(play.root.text()).toContain('Hidden model');

      const fast = yield* Play.make(wrap(FastInner), {});
      yield* fast.fire(labelled('Run'), 'press');
      yield* TestClock.adjust('2 seconds');
      yield* TestHost.settle;
      expect(fast.root.text()).toContain('Done');

      yield* fast.fire(labelled('A is better'), 'press');
      expect(fast.root.text()).toContain('You picked Juniper 3.');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'), TestClock.layer())),
    ),
  );
});
