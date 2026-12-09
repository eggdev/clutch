import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryRecordsComparison } from '@/src/gallery-records-comparison';

const Inner = Native.component({
  name: 'RecordsComparisonInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.view.children(
      galleryRecordsComparison(h)['records-table'](),
      galleryRecordsComparison(h)['comparison-table'](),
    ),
});

const Root = Native.component({
  name: 'RecordsComparisonRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

test('native records and comparison tables expose plan and feature text', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(Root, {});
        yield* TestHost.settle;
        yield* play.expect(Locator.text('Aurora Scoops, Reykjavik')).toExist();
        expect(play.root.text()).toContain('The records could not load. Check your connection.');
        expect(play.root.text()).not.toContain('0 records');
        expect(play.root.text()).toContain('Enterprise');
        expect(play.root.text()).toContain('Unlimited projects');
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')))),
  ));
