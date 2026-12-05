import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryAdvancedSeries } from '@/src/gallery-advanced-series';

const Samples = (name: 'charts-line' | 'charts-area') =>
  Native.component({
    name: `AdvancedSeries-${name}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: nativeThemeReads,
  }).make({ init: () => null, update: {}, view: (h) => galleryAdvancedSeries(h)[name]() });
const Root = (name: 'charts-line' | 'charts-area') =>
  Native.component({
    name: `AdvancedSeriesRoot-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => NativeThemeProvider(h, { view: () => Samples(name)(h, {}) }),
  });
for (const [name, initial, shuffled] of [
  ['charts-line', '900', '1007'],
  ['charts-area', '900', '941'],
] as const) {
  test(`native ${name} renders and accepts the dataset switch`, async () => {
    await Effect.runPromise(
      Effect.gen(function* () {
        const play = yield* Play.make(Root(name), {});
        expect(
          play.root.get(
            Locator.text(name === 'charts-line' ? 'Revenue and cost' : 'Visitors and signups'),
          ),
        ).toBeDefined();
        const chart = Locator.make('accessible chart', (root) =>
          Locator.elements(root).filter(
            (node) => node.props?.['accessibilityRole'] === 'adjustable',
          ),
        );
        yield* play.fire(chart, 'press', { x: 40, y: 120 });
        expect(play.root.text()).toContain(initial);
        const selected = Locator.make('selected dataset', (root) =>
          Locator.elements(root).filter((node) => {
            const state = node.props?.['accessibilityState'];
            return (
              typeof state === 'object' &&
              state !== null &&
              'selected' in state &&
              state.selected === true
            );
          }),
        );
        expect(Locator.textOf(play.root.get(selected))).toBe('Base');
        yield* play.fire(Locator.text('Shuffle'), 'press');
        expect(Locator.textOf(play.root.get(selected))).toBe('Shuffle');
        yield* play.fire(chart, 'press', { x: 40, y: 120 });
        expect(play.root.text()).toContain(shuffled);
      }).pipe(
        Effect.scoped,
        Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
      ) as Effect.Effect<void, unknown, never>,
    );
  });
}
