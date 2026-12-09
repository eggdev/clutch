import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryStatCard } from '@/src/gallery-stat-card';

const Samples = Native.component({
  name: 'StatCardGallerySamples',
  model: Schema.Null,
  message: Schema.Never,
  reads: nativeThemeReads,
}).make({ init: () => null, update: {}, view: (h) => galleryStatCard(h)['stat-card']() });
const Root = Native.component({
  name: 'StatCardGalleryTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => Samples(h, {}) }),
});

test('native stat card gallery renders all three original examples', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      for (const text of [
        'Total revenue',
        '$45,231.89',
        '+20.1%',
        'from last month',
        'Active residents',
        '2,350',
        '-3.2%',
        'since last week',
        'Occupancy',
        '94%',
        '0.0%',
        'Could not load',
      ]) {
        expect(Locator.textOf(play.root.get(Locator.text(text)))).toBe(text);
      }
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
