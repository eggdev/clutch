import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockPivotBuilder } from '@/src/gallery-block-pivot-builder';

const Demo = Html.component({
  name: 'BlockPivotBuilderTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockPivotBuilder(h)['block-pivot-builder'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });

test('web pivot builder renders totals, folds rows, clears and restores', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Bookings pivot');
      expect(play.root.text()).toContain('5,398 bookings in total.');
      expect(play.root.text()).toContain('Harbour Street');
      expect(play.root.text()).toContain('First visit');

      yield* play.click(button('Fold Harbour Street'));
      yield* play.click(button('Unfold Harbour Street'));

      yield* play.click(button(/Clear/u));
      expect(play.root.text()).toContain('Add a figure to Values to see totals.');
      expect(play.root.text()).toContain('Restore the table');

      yield* play.click(button('Restore the table'));
      expect(play.root.text()).toContain('5,398 bookings in total.');
    }),
  ));
