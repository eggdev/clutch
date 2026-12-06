import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockSemanticZoom } from '@/src/gallery-block-semantic-zoom';

const Inner = Native.component({
  name: 'NativeSemanticZoomInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSemanticZoom(h)['block-semantic-zoom'](),
});

const Root = Native.component({
  name: 'NativeSemanticZoomTest',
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

test('native semantic zoom zooms, flies into teams, and runs tour', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Fernhill at every scale');
      expect(play.root.text()).toContain('1.0x');

      yield* play.fire(labelled('Zoom in'), 'press');
      expect(play.root.text()).toContain('1.4x');

      yield* play.fire(labelled('Take the tour'), 'press');
      expect(play.root.text()).toContain('Stop tour');
      expect(play.root.text()).toContain('Platform');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
