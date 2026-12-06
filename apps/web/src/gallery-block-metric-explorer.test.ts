import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockMetricExplorer } from '@/src/gallery-block-metric-explorer';

const Demo = Html.component({
  name: 'BlockMetricExplorerTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMetricExplorer(h)['block-metric-explorer'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const radio = (name: string) => HtmlLocator.role('radio', { name });
const button = (name: string) => HtmlLocator.role('button', { name });
const chart = HtmlLocator.role('application');

test('web metric explorer switches metrics and ranges', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Compare two weeks');
      expect(play.root.text()).toContain('Bookings by week');

      yield* play.click(radio('No-show rate'));
      expect(play.root.text()).toContain('No-show rate by week');

      yield* play.click(radio('12 weeks'));
      expect(play.root.text()).toContain('No-show rate by week');
    }),
  ));

test('web metric explorer pins a week with keyboard and clears pin', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.fire(chart, 'keydown', { key: 'ArrowLeft' });
      yield* play.fire(chart, 'keydown', { key: 'Enter' });
      expect(play.root.text()).toContain('Clear pin');
      expect(play.root.text()).toContain('The pinned week itself');

      yield* play.click(button('Clear pin'));
      expect(play.root.text()).not.toContain('Clear pin');
    }),
  ));
