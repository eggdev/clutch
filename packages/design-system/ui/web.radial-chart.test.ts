import { expect, test } from 'bun:test';

import { RadialChart } from '@repo/design-system/ui/web/radial-chart';
import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

const Root = Html.component({
  name: 'RadialInteractionTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div.children(
      RadialChart(h, { name: 'chart-radial-grid' }),
      RadialChart(h, { name: 'chart-radial-shape' }),
    ),
});

const path = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter(
      (node) => node.tag === 'path' && node.attrs?.['aria-label'] === label,
    ),
  );
const radialGroup = Locator.make('radial plot', (root) =>
  Locator.elements(root).filter((node) => node.tag === 'svg' && node.attrs?.['role'] === 'group'),
);
const tooltip = Locator.make('tooltip', (root) =>
  Locator.elements(root).filter((node) => node.attrs?.['role'] === 'tooltip'),
);

test('radial tooltips respond to pointer, focus, blur and Escape; variants without source tooltips stay static', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Root, {});
        const chrome = path('Chrome: 275');
        yield* play.fire(chrome, 'pointerenter');
        yield* play.expect(tooltip).toExist();
        yield* play.fire(radialGroup, 'pointerleave');
        expect(
          Locator.elements(play.root.container).filter(
            (node) => node.attrs?.['role'] === 'tooltip',
          ),
        ).toHaveLength(0);

        yield* play.focus(chrome);
        yield* play.expect(tooltip).toExist();
        yield* play.keydown(radialGroup, 'Escape');
        expect(
          Locator.elements(play.root.container).filter(
            (node) => node.attrs?.['role'] === 'tooltip',
          ),
        ).toHaveLength(0);
        yield* play.focus(chrome);
        yield* play.blur(chrome);
        expect(
          Locator.elements(play.root.container).filter(
            (node) => node.attrs?.['role'] === 'tooltip',
          ),
        ).toHaveLength(0);

        const nodes = Locator.elements(play.root.container);
        const staticPath = nodes.find(
          (node) => node.tag === 'path' && node.attrs?.['aria-label'] === 'Safari: 1260',
        );
        expect(staticPath?.attrs?.['tabindex']).toBeUndefined();
        expect(nodes.some((node) => node.attrs?.['role'] === 'tooltip')).toBe(false);
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  );
});
