import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockRevenueGlobe } from '@/src/gallery-block-revenue-globe';

const Inner = Native.component({
  name: 'NativeRevenueGlobeInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockRevenueGlobe(h)['block-revenue-globe'](),
});

const Root = Native.component({
  name: 'NativeRevenueGlobeTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']) === label),
  );

test('native revenue globe selects a city and replays the day', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Payments arriving in Larkfield');
      expect(play.root.text()).toContain('London has sent the most so far');

      yield* play.fire(labelled('London'), 'press');
      expect(play.root.text()).toContain('London selected.');

      yield* play.fire(labelled('Replay today'), 'press');
      expect(play.root.text()).toContain('$0 from 0 payments by 00:00');

      for (let i = 0; i < 35; i++) {
        yield* TestClock.adjust('50 millis');
        yield* TestHost.settle;
      }
      expect(play.root.text()).toContain('16:41');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
