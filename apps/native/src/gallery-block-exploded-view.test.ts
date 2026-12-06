import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockExplodedView } from '@/src/gallery-block-exploded-view';

const Inner = Native.component({
  name: 'NativeExplodedViewInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockExplodedView(h)['block-exploded-view'](),
});

const Root = Native.component({
  name: 'NativeExplodedViewTest',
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

test('native exploded view renders layers and jumps between steps', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Inside the takings screen');
      expect(play.root.text()).toContain(
        'Screen. The takings screen a clinic owner opens each morning.',
      );
      expect(play.root.text()).toContain('$4,820');

      yield* play.fire(labelled('Spread'), 'press');
      expect(play.root.text()).toContain('Spread. Five layers pull apart, each with its own job.');

      yield* play.fire(labelled('Chart'), 'press');
      expect(play.root.text()).toContain(
        'Chart. The chart gives each day a bar, so a slow day stands out.',
      );

      yield* play.fire(labelled('Together'), 'press');
      expect(play.root.text()).toContain(
        'Together. The layers close and the screen stands up again.',
      );
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
