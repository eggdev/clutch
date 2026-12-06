import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockUptimeStatus } from '@/src/gallery-block-uptime-status';

const Inner = Native.component({
  name: 'NativeUptimeStatusInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockUptimeStatus(h)['block-uptime-status'](),
});

const Root = Native.component({
  name: 'NativeUptimeStatusTest',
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

test('native uptime status simulates outage and opens incident details', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('All 5 services good');
      expect(play.root.text()).toContain('Booking page averaged');

      yield* play.fire(labelled('Simulate incident'), 'press');
      expect(play.root.text()).toContain('Reminders at risk');
      expect(play.root.text()).toContain('Simulated outage');

      yield* play.fire(labelled('Simulated outage'), 'press');
      expect(play.root.text()).toContain('Not resolved (simulation)');

      yield* play.fire(labelled('All incidents'), 'press');
      expect(play.root.text()).toContain('Reminder texts sent late');

      yield* play.fire(labelled('End simulation'), 'press');
      expect(play.root.text()).toContain('All 5 services good');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
