import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryRecordsComparison } from '@/src/gallery-records-comparison';

const Root = Html.component({
  name: 'RecordsComparisonTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div.children(
      galleryRecordsComparison(h)['records-table'](),
      galleryRecordsComparison(h)['comparison-table'](),
    ),
});

test('web records and comparison tables render accessible features and tiers', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Root, {});
        yield* play.expect(HtmlLocator.role('textbox', { name: 'Search records' })).toExist();
        expect(play.root.text()).toContain('Aurora Scoops');
        expect(play.root.text()).toContain('4 records');
        yield* play.type(HtmlLocator.role('textbox', { name: 'Search records' }), 'tokyo');
        expect(play.root.text()).toContain('1 record');
        expect(play.root.text()).not.toContain('1 records');
        expect(play.root.text()).not.toContain('Aurora Scoops');
        yield* play.click(HtmlLocator.role('checkbox', { name: 'Select Kumo Creamery, Tokyo' }));
        expect(
          play.root.get(HtmlLocator.role('checkbox', { name: 'Select Kumo Creamery, Tokyo' }))
            .attrs?.['checked'],
        ).toBeUndefined();
        expect(play.root.text()).toContain('Enterprise');
        expect(play.root.text()).toContain('Unlimited projects');
        expect(play.root.text()).toContain('×');
        expect(play.root.text()).toContain('Not included');
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  ));
