import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockCohortRetention } from '@/src/gallery-block-cohort-retention';

const Inner = Native.component({
  name: 'NativeCohortRetentionInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockCohortRetention(h)['block-cohort-retention'](),
});

const Root = Native.component({
  name: 'NativeCohortRetentionTest',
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

test('native cohort retention switches segments, inspects cell, and opens curves', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Clinic retention');
      expect(play.root.text()).toContain('80.9%');

      yield* play.fire(labelled('Self-serve'), 'press');
      expect(play.root.text()).toContain('77.3%');

      yield* play.fire(labelled('Feb 2026 signups, month 0'), 'press');
      expect(play.root.text()).toContain('64 of 64 clinics');

      yield* play.fire(labelled('Curves'), 'press');
      yield* play.fire(labelled('Inspect Jun 2026'), 'press');
      expect(play.root.text()).toContain('Jun 2026 signups');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
