import { expect, test } from 'bun:test';

import {
  pipelineBoardMessage,
  pipelineDropMessage,
  pipelineMove,
} from '@repo/design-system/ui/pipeline-board-state';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryWorkspaceViews } from '@/src/gallery-workspace-views';

const root = (name: string, route: 'data-grid' | 'filter-builder' | 'pipeline-board') =>
  Html.component({
    name,
    model: Schema.Null,
    message: UiSchema.TaggedEnum({}),
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryWorkspaceViews(h)[route](),
  });

const Grid = root('WorkspaceDataGridTest', 'data-grid');
const Filters = root('WorkspaceFilterBuilderTest', 'filter-builder');
const Board = root('WorkspacePipelineBoardTest', 'pipeline-board');

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });
const option = (name: string) => HtmlLocator.role('option', { name });

test('web data grid sorts by a header and walks the pages', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Grid, {});
      const text = () => play.root.text();
      expect(text()).toContain('Amara Okafor');
      expect(text()).not.toContain('Farid Nasser');

      yield* play.click(button('Monthly cost'));
      expect(text()).toContain('Ines Moreau');
      expect(text().indexOf('Ines Moreau')).toBeLessThan(text().indexOf('Dana Levi'));

      yield* play.click(button('Go to next page'));
      expect(text()).toContain('6 - 10 of 12');
    }),
  ));

test('web filter builder swaps an operator, adds, duplicates and removes rules', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Filters, {});
      const text = () => play.root.text();
      expect(text()).toContain('Status');
      expect(text()).toContain('2 selected');
      expect(text()).toContain('Urgent');

      yield* play.click(button('has any of'));
      yield* play.click(option('has none of'));
      expect(text()).toContain('has none of');
      expect(text()).toContain('2 filters');

      yield* play.click(button('Add filter'));
      yield* play.click(option('Title'));
      expect(text()).toContain('contains');
      expect(text()).toContain('Enter text');
      expect(text()).toContain('3 filters');

      yield* play.click(button('Priority filter options'));
      yield* play.click(option('Duplicate'));
      expect(text()).toContain('4 filters');

      yield* play.click(button('Title filter options'));
      yield* play.click(option('Remove'));
      expect(text()).toContain('3 filters');
      expect(text()).not.toContain('Enter text');

      yield* play.click(button('Clear'));
      expect(text()).toContain('0 filters');
      expect(play.root.all(HtmlLocator.role('group'))).toHaveLength(0);
    }),
  ));

test('web filter builder picks values from a list and closes on Escape', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Filters, {});
      const text = () => play.root.text();
      yield* play.click(button('Add filter'));
      expect(play.root.all(HtmlLocator.role('option'))).toHaveLength(3);
      yield* play.fire(HtmlLocator.role('group', { name: 'Add a filter' }), 'keydown', {
        key: 'Escape',
      });
      expect(play.root.all(HtmlLocator.role('listbox'))).toHaveLength(0);

      yield* play.click(button('2 selected'));
      yield* play.click(option('Done'));
      expect(text()).toContain('3 selected');
    }),
  ));

test('web pipeline board lists stages, filters cards and moves a card', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Board, {});
      const text = () => play.root.text();
      expect(text()).toContain('Sales pipeline');
      for (const stage of ['To call', 'Called', 'Qualified']) {
        expect(text()).toContain(stage);
      }

      yield* play.type(HtmlLocator.role('textbox', { name: 'Filter cards' }), 'maren');
      expect(text()).toContain('Maren Voss');
      expect(text()).not.toContain('Tobias Kern');
      yield* play.type(HtmlLocator.role('textbox', { name: 'Filter cards' }), '');

      yield* play.click(HtmlLocator.role('radio', { name: 'List' }));
      expect(
        play.root.get(HtmlLocator.role('radio', { name: 'List' })).attrs?.['aria-checked'],
      ).toBe('true');
      yield* play.click(button('Move Maren Voss to Called'));
      expect(text()).toContain('Maren Voss moved to Called, position 3.');
      yield* play.click(button('Move Maren Voss to Qualified'));
      expect(text()).toContain('Maren Voss moved to Qualified, position 3.');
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
