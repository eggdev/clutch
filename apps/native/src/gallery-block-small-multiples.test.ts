import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockSmallMultiples } from '@/src/gallery-block-small-multiples';

const Inner = Native.component({
  name: 'NativeSmallMultiplesInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSmallMultiples(h)['block-small-multiples'](),
});
const Root = Native.component({
  name: 'NativeSmallMultiplesTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );

test('native small multiples switches scale, sort, and week crosshair', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Bookings by clinic');
      expect(play.root.text()).toContain('Latest week Oct 26');

      yield* play.fire(labelled('Shared scale'), 'press');
      expect(play.root.text()).toContain('594');

      yield* play.fire(labelled('Previous week'), 'press');
      expect(play.root.text()).toContain('Week of Oct 19');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
