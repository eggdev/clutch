import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockCustomerGalaxy } from '@/src/gallery-block-customer-galaxy';

const Inner = Native.component({
  name: 'NativeCustomerGalaxyInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockCustomerGalaxy(h)['block-customer-galaxy'](),
});

const Root = Native.component({
  name: 'NativeCustomerGalaxyTest',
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

test('native customer galaxy groups accounts, flies into cluster, and switches rank', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Every account at a glance');
      expect(play.root.text()).toContain('$413,874');
      expect(play.root.text()).toContain('1,800');
      expect(play.root.text()).toContain('1800 accounts in 3 clusters by plan.');

      yield* play.fire(labelled('Group, 233 accounts'), 'press');
      expect(play.root.text()).toContain('Group: 233 accounts, $200,740 a month.');

      yield* play.fire(labelled('Health'), 'press');
      expect(play.root.text()).toContain('1800 accounts in 4 clusters by health.');

      yield* play.fire(labelled('Accounts'), 'press');
      expect(play.root.text()).toContain('936');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
