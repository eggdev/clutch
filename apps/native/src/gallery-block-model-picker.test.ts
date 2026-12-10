import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockModelPicker } from '@/src/gallery-block-model-picker';

const Inner = Native.component({
  name: 'NativeModelPickerInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockModelPicker(h)['block-model-picker'](),
});

const Root = Native.component({
  name: 'NativeModelPickerTest',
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

test('native model picker switches model and effort', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Model for the clinic assistant');
      expect(play.root.text()).toContain('Juniper 3 from Kestrel.');
      expect(play.root.text()).toContain('400K');

      yield* play.fire(labelled('Model: Juniper 3, Medium effort'), 'press');
      yield* play.fire(labelled('High effort'), 'press');
      expect(play.root.text()).toContain('Thorough');

      yield* play.fire(labelled('Larch Flash'), 'press');
      expect(play.root.text()).toContain('Larch Flash from Brightwater.');
      expect(play.root.text()).toContain('200K');
      expect(play.root.text()).toContain('$0.40');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
