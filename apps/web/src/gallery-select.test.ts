import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { gallerySelect } from '@/src/gallery-select';

const Root = Html.component({
  name: 'SelectGalleryTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => gallerySelect(h).select(),
});
const fruit = HtmlLocator.role('combobox', { name: 'Fruit' });

test('web fruit select lists its two groups and nothing else, and picks an option', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Root, {});
        expect(play.root.text()).not.toContain('Fruits');
        yield* play.click(fruit);
        const text = play.root.text();
        expect(text).toContain('Fruits');
        expect(text).toContain('Vegetables');
        expect(text).not.toContain('Scroll option');
        yield* play.click(HtmlLocator.role('option', { name: 'Blueberry' }));
        expect(play.root.text()).toContain('Blueberry');
        expect(play.root.text()).not.toContain('Vegetables');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});
