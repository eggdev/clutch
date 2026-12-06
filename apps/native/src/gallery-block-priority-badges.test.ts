import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockPriorityBadges } from '@/src/gallery-block-priority-badges';

const Inner = Native.component({
  name: 'NativePriorityBadgesInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockPriorityBadges(h)['block-priority-badges'](),
});

const Root = Native.component({
  name: 'NativePriorityBadgesTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

test('native priority badges renders all four priority levels', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Urgent');
      expect(play.root.text()).toContain('High');
      expect(play.root.text()).toContain('Medium');
      expect(play.root.text()).toContain('Low');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
