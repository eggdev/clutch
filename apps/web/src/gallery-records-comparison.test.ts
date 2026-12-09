import { expect, test } from 'bun:test';

import { RecordsTable } from '@repo/design-system/ui/web/records-table';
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
  view: (h) => h.div.children(RecordsTable(h), galleryRecordsComparison(h)['comparison-table']()),
});

test('web records and comparison tables render accessible features and tiers', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Root, {});
        yield* play.expect(HtmlLocator.role('textbox', { name: 'Search records' })).toExist();
        expect(play.root.text()).toContain('Aurora Scoops');
        expect(play.root.text()).toContain('Enterprise');
        expect(play.root.text()).toContain('Unlimited projects');
        expect(play.root.text()).toContain('×');
        expect(play.root.text()).toContain('Not included');
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  ));
