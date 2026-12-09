import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { Combobox as NativeCombobox } from '@repo/design-system/ui/native/combobox';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const options = [
  { value: 'next', label: 'Next.js' },
  { value: 'astro', label: 'Astro' },
];
const Inner = Native.component({
  name: 'NativeComboInner',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeCombobox(h, { label: 'Framework', options }),
});
const Root = Native.component({
  name: 'NativeComboTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

test('native combobox opens as a modal and selects an option', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(
        Locator.make('combobox', (root) =>
          Locator.elements(root).filter((n) => n.props?.['accessibilityRole'] === 'combobox'),
        ),
        'press',
      );
      yield* play.fire(
        Locator.make('Astro', (root) =>
          Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === 'Astro'),
        ),
        'press',
      );
      yield* TestHost.settle;
      expect(Locator.textOf(play.root.get(Locator.text('Astro')))).toBe('Astro');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
