import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockBudgetVariance } from '@/src/gallery-block-budget-variance';

const Demo = Html.component({
  name: 'BlockBudgetVarianceTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockBudgetVariance(h)['block-budget-variance'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const team = (name: string) => HtmlLocator.role('button', { name: new RegExp(`^${name}`, 'u') });
test('web budget variance opens one team at a time', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Fernhill operating spend, October 2026');
      expect(play.root.get(team('Product and engineering,')).attrs).toHaveProperty(
        'aria-expanded',
        'true',
      );
      expect(play.root.get(team('Growth,')).attrs).toHaveProperty('aria-expanded', 'false');

      yield* play.click(team('Growth,'));
      expect(play.root.get(team('Growth,')).attrs).toHaveProperty('aria-expanded', 'true');
      expect(play.root.get(team('Product and engineering,')).attrs).toHaveProperty(
        'aria-expanded',
        'false',
      );

      yield* play.click(team('Growth,'));
      expect(play.root.get(team('Growth,')).attrs).toHaveProperty('aria-expanded', 'false');
    }),
  ));

test('web budget variance rescales a team to the picked period', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(() => play.root.get(team('Operations, \\$93\\.4K of \\$101\\.0K'))).not.toThrow();

      yield* play.click(HtmlLocator.role('radio', { name: 'Quarter' }));
      expect(play.root.text()).toContain('Fernhill operating spend, July to October 2026');
      expect(() => play.root.get(team('Operations, \\$394\\.5K of \\$404\\.0K'))).not.toThrow();

      yield* play.click(HtmlLocator.role('radio', { name: 'Year to date' }));
      expect(play.root.text()).toContain('January to October 2026');
    }),
  ));
