import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { gallerySidebar } from '@/src/gallery-sidebar';

const Gallery = Html.component({
  name: 'SidebarGalleryTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => h.div.children(gallerySidebar(h).sidebar(), gallerySidebar(h)['sidebar-nav']()),
});

test('web sidebar collapses, expands, and selects an item', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Gallery, {});
        yield* play.click(HtmlLocator.role('button', { name: 'Collapse' }));
        expect(play.root.get(HtmlLocator.role('button', { name: 'Expand' }))).toBeDefined();
        yield* play.click(HtmlLocator.role('button', { name: 'Expand' }));
        yield* play.click(HtmlLocator.role('button', { name: 'Calendar' }));
        expect(
          play.root.get(HtmlLocator.role('button', { name: 'Calendar' })).attrs?.['aria-current'],
        ).toBe('page');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ) as Effect.Effect<void, unknown, never>,
  );
});

test('web sidebar nav switches active item and increments New task badge', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Gallery, {});
        yield* play.click(HtmlLocator.role('button', { name: 'Inbox' }));
        expect(
          play.root.get(HtmlLocator.role('button', { name: 'Inbox' })).attrs?.['aria-current'],
        ).toBe('page');
        yield* play.click(HtmlLocator.role('button', { name: 'New task' }));
        expect(play.root.text()).toContain('5');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ) as Effect.Effect<void, unknown, never>,
  );
});
