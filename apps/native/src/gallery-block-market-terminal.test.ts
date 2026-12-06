import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockMarketTerminal } from '@/src/gallery-block-market-terminal';

const Inner = Native.component({
  name: 'NativeMarketTerminalInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMarketTerminal(h)['block-market-terminal'](),
});

const Root = Native.component({
  name: 'NativeMarketTerminalTest',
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

test('native market terminal switches watchlist symbol and places order', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Fernhill Health, Northbridge exchange');
      expect(play.root.text()).toContain('Order FERN');

      yield* play.fire(labelled('MDBK'), 'press');
      expect(play.root.text()).toContain('Order MDBK');

      yield* play.fire(labelled('Place buy order'), 'press');
      expect(play.root.text()).toContain('Buy 10 MDBK');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
