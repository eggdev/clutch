import { expect, test } from 'bun:test';

import {
  samplePipelineCards,
  samplePipelineStages,
} from '@repo/design-system/fixtures/pipeline-board';
import { applyPipelineMove } from '@repo/design-system/ui/pipeline-board-options';
import {
  pipelineAnnouncement,
  pipelineBoardMessage,
  pipelineBoardProps,
  pipelineDropMessage,
  pipelineMove,
} from '@repo/design-system/ui/pipeline-board-state';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryPipelineBoard } from '@/src/gallery-pipeline-board';

const Board = Html.component({
  name: 'GalleryPipelineBoardTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryPipelineBoard(h)['pipeline-board'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

/** The first match: the live board comes before the states. */
const first = (locator: Locator.Locator) =>
  Locator.make(`first ${locator.description}`, (root) => locator.all(root).slice(0, 1));
const live = first(Locator.attr('data-slot', 'pipeline-board'));
const inLive = (locator: Locator.Locator) => Locator.inside(live, locator);

test('web pipeline board filters cards and moves a card the caller stores', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Board, {});
      const liveText = () => Locator.textOf(play.root.get(live));
      expect(liveText()).toContain('Sales pipeline');
      for (const stage of ['To call', 'Called', 'Qualified']) {
        expect(liveText()).toContain(stage);
      }

      const filter = inLive(HtmlLocator.role('textbox', { name: 'Filter cards' }));
      yield* play.type(filter, 'maren');
      expect(liveText()).toContain('Maren Voss');
      expect(liveText()).not.toContain('Tobias Kern');
      expect(liveText()).toContain('No cards match “maren”');
      yield* play.type(filter, '');

      yield* play.click(inLive(HtmlLocator.role('radio', { name: 'List' })));
      expect(
        play.root.get(inLive(HtmlLocator.role('radio', { name: 'List' }))).attrs?.['aria-checked'],
      ).toBe('true');
      yield* play.click(inLive(HtmlLocator.role('button', { name: 'Move Maren Voss to Called' })));
      expect(liveText()).toContain('Maren Voss moved to Called, position 3.');
      yield* play.click(
        inLive(HtmlLocator.role('button', { name: 'Move Maren Voss to Qualified' })),
      );
      expect(liveText()).toContain('Maren Voss moved to Qualified, position 3.');
    }),
  ));

test('web pipeline board shows loading, error with Retry, and a pending card', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Board, {});
      expect(
        play.root.all(HtmlLocator.role('status', { name: 'Loading the pipeline' })),
      ).toHaveLength(1);
      expect(play.root.text()).toContain('The pipeline could not load. Check your connection.');
      const pendingMove = play.root.get(
        first(HtmlLocator.role('button', { name: 'Move Jonas Falk to Qualified' })).pipe(
          Locator.inside(first(Locator.attr('data-gallery-state', 'A move in flight'))),
        ),
      );
      expect(pendingMove.attrs?.['disabled']).toBe('');

      const empty = Locator.inside(
        first(Locator.attr('data-gallery-state', 'Empty')),
        Locator.text('No cards'),
      );
      expect(play.root.all(empty)).toHaveLength(3);
      expect(play.root.text()).toContain('Bartholomew Featherstonehaugh-Montgomery');

      yield* play.click(HtmlLocator.role('button', { name: 'Retry' }));
      expect(play.root.text()).not.toContain('The pipeline could not load.');
    }),
  ));

test('pipeline moves keep the order of every stage', () => {
  const layout = [
    { id: 'a', cardIds: ['1', '2'] },
    { id: 'b', cardIds: ['3'] },
  ];
  const across = pipelineMove(layout, '1', 'b', 0);
  expect(across?.layout).toEqual([
    { id: 'a', cardIds: ['2'] },
    { id: 'b', cardIds: ['1', '3'] },
  ]);
  expect(across?.move).toEqual({ id: '1', from: 'a', to: 'b', index: 0 });
  expect(pipelineMove(layout, '1', 'a', 0)).toBeNull();
  expect(pipelineMove(layout, '1', 'missing', 0)).toBeNull();
  expect(pipelineMove(layout, '2', 'a', 0)?.layout[0]?.cardIds).toEqual(['2', '1']);
  expect(
    pipelineDropMessage([{ id: 'b', items: [{ id: '1' }, { id: '3' }] }], {
      itemId: '1',
      toColumnId: 'b',
      toIndex: 0,
    }),
  ).toEqual(pipelineBoardMessage.Dropped({ id: '1', to: 'b', before: '3' }));
  expect(pipelineDropMessage([])).toBeUndefined();
});

const stageOf = (cards: typeof samplePipelineCards, stage: string) =>
  cards.filter((c) => c.stage === stage).map((c) => c.id);

test('applyPipelineMove places the card at its index in the new stage', () => {
  expect(samplePipelineStages.map((s) => s.id)).toEqual(['new', 'called', 'qualified']);
  const moved = applyPipelineMove(samplePipelineCards, {
    id: 'c1',
    from: 'new',
    to: 'called',
    index: 1,
  });
  expect(stageOf(moved, 'called')).toEqual(['c4', 'c1', 'c5']);
  expect(stageOf(moved, 'new')).toEqual(['c2', 'c3']);
  const last = applyPipelineMove(samplePipelineCards, {
    id: 'c1',
    from: 'new',
    to: 'qualified',
    index: 2,
  });
  expect(stageOf(last, 'qualified')).toEqual(['c6', 'c7', 'c1']);
  const within = applyPipelineMove(samplePipelineCards, {
    id: 'c3',
    from: 'new',
    to: 'new',
    index: 0,
  });
  expect(stageOf(within, 'new')).toEqual(['c3', 'c1', 'c2']);
});

test('a move is announced once the cards show it, and a board without onMove is read-only', () => {
  const props = pipelineBoardProps({
    title: 'Sales pipeline',
    stages: samplePipelineStages,
    cards: samplePipelineCards,
  });
  expect(props.readOnly).toBe(true);
  const model = { view: 'list', query: '', moved: { id: 'c1', to: 'called', index: 0 } };
  expect(pipelineAnnouncement(props, model)).toBe('');
  // A declined reorder inside one stage keeps the card where it was: silent too.
  const reorder = { view: 'list', query: '', moved: { id: 'c2', to: 'new', index: 0 } };
  expect(pipelineAnnouncement(props, reorder)).toBe('');
  const stored = pipelineBoardProps({
    title: 'Sales pipeline',
    stages: samplePipelineStages,
    cards: applyPipelineMove(samplePipelineCards, {
      id: 'c1',
      from: 'new',
      to: 'called',
      index: 0,
    }),
    onMove: (move) => move,
  });
  expect(stored.readOnly).toBe(false);
  expect(stored.canRetry).toBe(false);
  expect(pipelineAnnouncement(stored, model)).toBe('Maren Voss moved to Called, position 1.');
  // While the move is being saved, the live region waits.
  expect(pipelineAnnouncement({ ...stored, pending: ['c1'] }, model)).toBe('');
});
