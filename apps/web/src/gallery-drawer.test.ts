import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryDrawer } from '@/src/gallery-drawer';

const Samples = Html.component({
  name: 'DrawerSamples',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryDrawer(h).drawer(),
});

test('web drawer opens and dismisses with its close control', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Samples, {});
        yield* play.click(HtmlLocator.role('button', { name: 'Open Drawer' }));
        yield* play.expect(Locator.text('Move Goal')).toExist();
        yield* play.click(HtmlLocator.role('button', { name: 'Cancel' }));
        expect(() => play.root.get(Locator.text('Move Goal'))).toThrow();
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});
