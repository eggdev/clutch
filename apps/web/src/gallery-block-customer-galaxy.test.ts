import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockCustomerGalaxy } from '@/src/gallery-block-customer-galaxy';

const Demo = Html.component({
  name: 'BlockCustomerGalaxyTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockCustomerGalaxy(h)['block-customer-galaxy'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web customer galaxy groups accounts, flies into cluster, and switches rank', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Every account at a glance');
      expect(play.root.text()).toContain('$413,874');
      expect(play.root.text()).toContain('1,800');
      expect(play.root.text()).toContain('1800 accounts in 3 clusters by plan.');

      yield* play.click(HtmlLocator.role('button', { name: /^Group \$200,740/u }));
      expect(play.root.text()).toContain('Group: 233 accounts, $200,740 a month.');

      yield* play.click(HtmlLocator.role('radio', { name: 'Health' }));
      expect(play.root.text()).toContain('1800 accounts in 4 clusters by health.');

      yield* play.click(HtmlLocator.role('radio', { name: 'Accounts' }));
      expect(play.root.text()).toContain('936');
    }),
  ));
