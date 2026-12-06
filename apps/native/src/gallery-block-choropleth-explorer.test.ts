import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockChoroplethExplorer } from '@/src/gallery-block-choropleth-explorer';

const Inner = Native.component({
  name: 'NativeChoroplethExplorerInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockChoroplethExplorer(h)['block-choropleth-explorer'](),
});

const Root = Native.component({
  name: 'NativeChoroplethExplorerTest',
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

test('native choropleth explorer switches metrics, opens region clinics, and returns', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Service regions');
      expect(play.root.text()).toContain('17,301 bookings, last 30 days');
      expect(play.root.text()).toContain('Kestrel Down is highest, Oakhaven lowest.');

      yield* play.fire(labelled('No-shows'), 'press');
      expect(play.root.text()).toContain('No-shows by region');
      expect(play.root.text()).toContain('Fenshore is highest, Nethercombe lowest.');

      yield* play.fire(labelled('Brackenmoor:'), 'press');
      expect(play.root.text()).toContain('All regions');
      expect(play.root.text()).toContain('Copper Row');
      expect(play.root.text()).toContain('Heron Court');

      yield* play.fire(labelled('All regions'), 'press');
      expect(play.root.text()).toContain('No-shows by region');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
