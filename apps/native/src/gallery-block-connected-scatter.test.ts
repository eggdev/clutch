import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockConnectedScatter } from '@/src/gallery-block-connected-scatter';

const Inner = Native.component({
  name: 'NativeConnectedScatterInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockConnectedScatter(h)['block-connected-scatter'](),
});

const Root = Native.component({
  name: 'NativeConnectedScatterTest',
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

test('native connected scatter switches channels and toggles play/pause', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Cost of new clinics');
      expect(play.root.text()).toContain('Oct 2026');
      expect(play.root.text()).toContain('Out of target');

      yield* play.fire(labelled('Referrals'), 'press');
      expect(play.root.text()).toContain('In target');
      expect(play.root.text()).toContain('$770');

      yield* play.fire(labelled('Play'), 'press');
      expect(play.root.text()).toContain('Nov 2025');
      expect(play.root.text()).toContain('Pause');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
