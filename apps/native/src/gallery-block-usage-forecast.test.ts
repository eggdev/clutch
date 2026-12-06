import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockUsageForecast } from '@/src/gallery-block-usage-forecast';

const Inner = Native.component({
  name: 'NativeUsageForecastInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockUsageForecast(h)['block-usage-forecast'](),
});

const Root = Native.component({
  name: 'NativeUsageForecastTest',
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

test('native usage forecast switches tabs and adjusts budget', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Usage this billing period');
      expect(play.root.text()).toContain('Text reminders reach the budget on Nov 6.');
      expect(play.root.text()).toContain('Budget 8,000');

      yield* play.fire(labelled('Increase budget'), 'press');
      expect(play.root.text()).toContain('Budget 8,250');

      yield* play.fire(labelled('Video'), 'press');
      expect(play.root.text()).toContain('Video visits stay under the budget this period.');
      expect(play.root.text()).toContain('None expected');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
