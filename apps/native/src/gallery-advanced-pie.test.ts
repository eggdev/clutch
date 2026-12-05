import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryAdvancedPie } from '@/src/gallery-advanced-pie';

const Samples = (name: 'charts-pie' | 'charts-pie-center') =>
  Native.component({
    name: `AdvancedPieGallery-${name}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: nativeThemeReads,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryAdvancedPie(h)[name](),
  });
const Root = (name: 'charts-pie' | 'charts-pie-center') =>
  Native.component({
    name: `AdvancedPieGalleryTest-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => NativeThemeProvider(h, { view: () => Samples(name)(h, {}) }),
  });

for (const [name, label, initial, after] of [
  ['charts-pie', 'Chrome', '420', '250'],
  ['charts-pie-center', 'Rent', '620', '380'],
] as const) {
  test(`native ${name} renders and updates legend values on shuffle`, async () => {
    await Effect.runPromise(
      Effect.gen(function* () {
        const play = yield* Play.make(Root(name), {});
        for (const text of [
          label,
          initial,
          ...(name === 'charts-pie-center' ? ['$1080', 'Revenue', 'Collected', '1080 USD'] : []),
        ]) {
          expect(play.root.get(Locator.text(text))).toBeDefined();
        }
        yield* play.fire(Locator.text('Shuffle'), 'press');
        expect(play.root.get(Locator.text(after))).toBeDefined();
        if (name === 'charts-pie-center') {
          expect(play.root.get(Locator.text('1080 USD'))).toBeDefined();
        }
        expect(() => play.root.get(Locator.text(initial))).toThrow();
      }).pipe(
        Effect.scoped,
        Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
      ) as Effect.Effect<void, unknown, never>,
    );
  });
}
