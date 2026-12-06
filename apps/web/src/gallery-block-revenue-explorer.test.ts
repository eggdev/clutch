import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockRevenueExplorer } from '@/src/gallery-block-revenue-explorer';

const Demo = Html.component({
  name: 'BlockRevenueExplorerTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockRevenueExplorer(h)['block-revenue-explorer'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

test('web revenue explorer switches range, toggles series and nudges brush window', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Recurring revenue');
      expect(play.root.text()).toContain('Nov 2025 to Oct 2026, 12 months');

      yield* play.click(HtmlLocator.role('radio', { name: '6M' }));
      expect(play.root.text()).toContain('May 2026 to Oct 2026, 6 months');

      yield* play.click(HtmlLocator.role('button', { name: 'Lost' }));
      expect(
        play.root.get(HtmlLocator.role('button', { name: 'Lost' })).attrs?.['aria-pressed'],
      ).toBe('false');

      yield* play.click(HtmlLocator.role('switch', { name: 'Show earlier months' }));
      expect(
        play.root.get(HtmlLocator.role('switch', { name: 'Show earlier months' })).attrs?.[
          'aria-checked'
        ],
      ).toBe('true');
    }),
  ));
