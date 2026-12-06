import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockLineReplay } from '@/src/gallery-block-line-replay';

const Inner = Native.component({
  name: 'NativeLineReplayInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockLineReplay(h)['block-line-replay'](),
});

const Root = Native.component({
  name: 'NativeLineReplayTest',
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

test('native line replay jumps to key moments and changes speed', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Booking page, Thursday replay');
      expect(play.root.text()).toContain('00:00');

      yield* play.fire(labelled('Reminder texts sent'), 'press');
      expect(play.root.text()).toContain('07:10');
      expect(play.root.text()).toContain('372');

      yield* play.fire(labelled('2x speed'), 'press');
      yield* play.fire(labelled('Play'), 'press');
      yield* play.fire(labelled('Pause'), 'press');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
