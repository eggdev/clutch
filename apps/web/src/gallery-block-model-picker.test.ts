import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockModelPicker } from '@/src/gallery-block-model-picker';

const Demo = Html.component({
  name: 'BlockModelPickerTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockModelPicker(h)['block-model-picker'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web model picker switches model and effort', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Model for the clinic assistant');
      expect(play.root.text()).toContain('Juniper 3 from Kestrel.');
      expect(play.root.text()).toContain('400K');
      expect(play.root.text()).toContain('$3.00');

      yield* play.click(HtmlLocator.role('button', { name: /Model: Juniper 3, Medium effort/u }));
      yield* play.click(HtmlLocator.role('radio', { name: 'High' }));
      expect(play.root.text()).toContain('Thorough');

      yield* play.click(HtmlLocator.role('radio', { name: /Larch Flash/u }));
      expect(play.root.text()).toContain('Larch Flash from Brightwater.');
      expect(play.root.text()).toContain('200K');
      expect(play.root.text()).toContain('$0.40');
    }),
  ));
