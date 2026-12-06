import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockMarketTerminal } from '@/src/gallery-block-market-terminal';

const Demo = Html.component({
  name: 'BlockMarketTerminalTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMarketTerminal(h)['block-market-terminal'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });
const radio = (name: string) => HtmlLocator.role('radio', { name });

test('web market terminal switches symbol, toggles range, validates and places order', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Fernhill Health, Northbridge exchange');
      expect(play.root.text()).toContain('Order FERN');

      yield* play.click(HtmlLocator.role('button', { name: /MDBK/u }));
      expect(play.root.text()).toContain('Order MDBK');

      yield* play.click(radio('1M'));
      yield* play.click(radio('Limit'));
      yield* play.type(HtmlLocator.role('textbox', { name: 'Shares' }), '0');
      expect(play.root.text()).toContain('Shares must be at least 1.');

      yield* play.type(HtmlLocator.role('textbox', { name: 'Shares' }), '5');
      yield* play.click(button('Place buy order'));
      expect(play.root.text()).toContain('Buy 5 MDBK');
    }),
  ));
