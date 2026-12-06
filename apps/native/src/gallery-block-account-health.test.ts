import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockAccountHealth } from '@/src/gallery-block-account-health';

const Inner = Native.component({
  name: 'NativeAccountHealthInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAccountHealth(h)['block-account-health'](),
});
const Root = Native.component({
  name: 'NativeAccountHealthTest',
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

test('native account health switches the period, writes a summary and files a task', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Calder and Wren Physiotherapy');
      expect(play.root.text()).toContain('Renews Dec 12, 42 days left');
      expect(play.root.get(labelled('Bookings made')).props?.['accessibilityLabel']).toBe(
        'Bookings made, 395 a week, down 12.6%, At risk',
      );

      yield* play.fire(labelled('90 days'), 'press');
      expect(play.root.get(labelled('Bookings made')).props?.['accessibilityLabel']).toBe(
        'Bookings made, 395 a week, down 26.2%, At risk',
      );
      expect(play.root.get(labelled('Watch. Down')).props?.['accessibilityLabel']).toContain(
        'Down 9 points in 90 days',
      );

      yield* play.fire(labelled('Write again'), 'press');
      expect(play.root.text()).toContain('Writing');
      yield* TestClock.adjust('1100 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Staff sign-ins are down 26.3%');

      yield* play.fire(labelled('Add to my tasks'), 'press');
      expect(play.root.text()).toContain('Added to my tasks');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
