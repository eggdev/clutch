import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockJourneyFlow } from '@/src/gallery-block-journey-flow';

const Inner = Native.component({
  name: 'NativeJourneyFlowInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockJourneyFlow(h)['block-journey-flow'](),
});

const Root = Native.component({
  name: 'NativeJourneyFlowTest',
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

test('native journey flow switches channels and traces a step', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Booking journey');
      expect(play.root.text()).toContain('8,000');
      expect(play.root.text()).toContain('3,030');

      yield* play.fire(labelled('Search'), 'press');
      expect(play.root.text()).toContain('4,200');
      expect(play.root.text()).toContain('1,722');

      yield* play.fire(labelled('Visited:'), 'press');
      expect(play.root.text()).toContain('Visited: 8,000 people from all channels.');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
