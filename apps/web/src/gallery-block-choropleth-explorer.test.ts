import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockChoroplethExplorer } from '@/src/gallery-block-choropleth-explorer';

const Demo = Html.component({
  name: 'BlockChoroplethExplorerTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockChoroplethExplorer(h)['block-choropleth-explorer'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web choropleth explorer switches metrics, opens region clinics, and returns', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Service regions');
      expect(play.root.text()).toContain('17,301 bookings, last 30 days');
      expect(play.root.text()).toContain('Kestrel Down is highest, Oakhaven lowest.');

      yield* play.click(HtmlLocator.role('radio', { name: 'No-shows' }));
      expect(play.root.text()).toContain('No-shows by region');
      expect(play.root.text()).toContain('Fenshore is highest, Nethercombe lowest.');

      yield* play.click(HtmlLocator.role('option', { name: /Brackenmoor/u }));
      expect(play.root.text()).toContain('All regions');
      expect(play.root.text()).toContain('Copper Row');
      expect(play.root.text()).toContain('Heron Court');

      yield* play.click(HtmlLocator.role('button', { name: 'All regions' }));
      expect(play.root.text()).toContain('No-shows by region');
    }),
  ));
