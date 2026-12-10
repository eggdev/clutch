import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockLeadScoring } from '@/src/gallery-block-lead-scoring';

const Inner = Native.component({
  name: 'NativeLeadScoringInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockLeadScoring(h)['block-lead-scoring'](),
});

const Root = Native.component({
  name: 'NativeLeadScoringTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).includes(label)),
  );

test('native lead scoring expands leads, sorts, and toggles rescoring', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Inbound leads');
      expect(play.root.text()).toContain('Pricing page twice');

      yield* play.fire(labelled('Tobias Grant'), 'press');
      expect(play.root.text()).toContain('Demo booked');

      yield* play.fire(labelled('Sort by Newest'), 'press');
      yield* play.fire(labelled('Rescore the leads'), 'press');
      expect(play.root.text()).toContain('Rescoring 7 leads');
      yield* play.fire(labelled('Stop rescoring'), 'press');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
