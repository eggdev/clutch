import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { dialogSampleCopy as copy } from '@repo/application/ui/gallery-dialog';
import { NativeThemeProvider } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { DialogStates } from '@/src/gallery-dialog-states';

const Root = Native.component({
  name: 'DialogStatesRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => DialogStates(h, { key: 'states' }) }),
});

const byLabel = (label: string) =>
  Locator.make(label, (node) =>
    Locator.elements(node).filter((el) => el.props?.['accessibilityLabel'] === label),
  );
const provide = Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')));
const texts = (root: Locator.Node, text: string) => Locator.all(root, Locator.text(text));

test('native whole dialogs: a small destructive confirm, and a large one only its footer closes', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(byLabel(copy.deleteTrigger), 'press');
      yield* TestHost.settle;
      expect(texts(play.root.container, copy.deleteTitle)).toHaveLength(1);
      const modal = Locator.elements(play.root.container).find((el) => el.tag === 'modal');
      expect(modal?.props?.['transparent']).toBe(true);
      const panel = Locator.elements(play.root.container).find(
        (el) => el.props?.['accessibilityViewIsModal'] === true,
      );
      const small = panel?.props?.['maxWidth'];
      expect(Locator.all(play.root.container, byLabel(copy.cancel))).toHaveLength(1);
      const confirms = Locator.all(play.root.container, byLabel(copy.deleteTrigger));
      yield* play.fire(byLabel(copy.cancel), 'press');
      yield* TestHost.settle;
      expect(texts(play.root.container, copy.deleteTitle)).toHaveLength(0);
      expect(confirms.length).toBe(2);

      yield* play.fire(byLabel(copy.renameTrigger), 'press');
      yield* TestHost.settle;
      const large = Locator.elements(play.root.container).find(
        (el) => el.props?.['accessibilityViewIsModal'] === true,
      )?.props?.['maxWidth'];
      expect(Number(large)).toBeGreaterThan(Number(small));
      expect(Locator.all(play.root.container, byLabel('Close'))).toHaveLength(0);
      yield* play.fire(byLabel(copy.save), 'press');
      yield* TestHost.settle;
      expect(
        Locator.elements(play.root.container).filter(
          (el) => el.props?.['accessibilityViewIsModal'] === true,
        ),
      ).toHaveLength(0);
      expect(texts(play.root.container, copy.saved)).toHaveLength(1);
    }).pipe(Effect.scoped, provide),
  );
});
