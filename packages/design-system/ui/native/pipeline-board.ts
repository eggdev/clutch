import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Kanban } from '@repo/design-system/ui/native/kanban';
import { SearchInput } from '@repo/design-system/ui/native/search-input';
import { workspaceViews } from '@repo/design-system/ui/native/styles/workspace-views';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { PipelineBoardOptions } from '@repo/design-system/ui/pipeline-board-options';
import {
  pipelineBoardEmit,
  pipelineBoardMessage as Message,
  pipelineBoardProps,
  pipelineBoardSpec,
  pipelineBoardState,
  pipelineDropMessage,
  pipelineViews,
  pipelineVisible,
} from '@repo/design-system/ui/pipeline-board-state';
import type { PipelineCardProps } from '@repo/design-system/ui/pipeline-board-state';
import { ArrowLeft, ArrowRight } from 'lucide';

const Control = Native.component({ ...pipelineBoardSpec, reads: nativeThemeReads }).make({
  ...pipelineBoardState,
  view: (h, model) => {
    const { theme } = h.reads;
    const s = workspaceViews(theme);
    const { title, description, label } = h.props;
    const id = h.id('pipeline');
    const columns = pipelineVisible(h.props, model);

    const body = (card: PipelineCardProps) =>
      h.view
        .style(s.cardBody.view)
        .children(
          h.text.style({ ...s.cardName.view, ...s.cardName.text }).children(card.name),
          ...[card.detail, card.age, card.note]
            .filter((line) => line !== '')
            .map((line) => h.text.style({ ...s.cardMeta.view, ...s.cardMeta.text }).children(line)),
        );

    const step = (card: PipelineCardProps, to: string, delta: number, icon: typeof ArrowLeft) =>
      Pressable(h, { onPress: Message.Stepped({ id: card.id, delta }) })
        .key(`${card.id}-${delta}`)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', `Move ${card.name} to ${to}`)
        .style(s.moveButton.view)
        .children(Icon(h, { icon, size: 14, color: theme.fgMuted }));

    const stages = () =>
      columns.map((column, index) =>
        h.view
          .key(column.id)
          .prop('accessibilityLabel', `${column.label}, ${column.cards.length} cards`)
          .style(s.stage.view)
          .children(
            h.view
              .style(s.stageHeader.view)
              .children(
                h.text.style({ ...s.stageTitle.view, ...s.stageTitle.text }).children(column.label),
                h.text
                  .style({ ...s.stageCount.view, ...s.stageCount.text })
                  .children(String(column.cards.length)),
              ),
            ...(column.cards.length === 0
              ? [h.text.style({ ...s.cardMeta.view, ...s.cardMeta.text }).children('No cards')]
              : column.cards.map((card) =>
                  h.view
                    .key(card.id)
                    .prop('accessibilityLabel', card.name)
                    .style(s.card.view)
                    .children(
                      body(card),
                      h.view
                        .style(s.cardActions.view)
                        .children(
                          columns[index - 1] === undefined
                            ? null
                            : step(card, columns[index - 1]?.label ?? '', -1, ArrowLeft),
                          columns[index + 1] === undefined
                            ? null
                            : step(card, columns[index + 1]?.label ?? '', 1, ArrowRight),
                        ),
                    ),
                )),
          ),
      );

    return h.view.style(s.board.view).children(
      h.view.style(s.boardHeader.view).children(
        h.view.children(
          h.text.style({ ...s.boardTitle.view, ...s.boardTitle.text }).children(title),
          description === ''
            ? null
            : h.text
                .style({ ...s.boardDescription.view, ...s.boardDescription.text })
                .children(description),
        ),
        h.view.style(s.boardControls.view).children(
          SearchInput(h, {
            value: model.query,
            attrs: { 'aria-label': 'Filter cards', placeholder: 'Filter cards…' },
            onInput: (query) => Message.Searched({ query }),
            onClear: () => Message.Searched({ query: '' }),
          }),
          h.view
            .prop('accessibilityRole', 'radiogroup')
            .prop('accessibilityLabel', label)
            .style(s.viewSwitch.view)
            .children(
              ...pipelineViews.map((option) => {
                const on = model.view === option.view;
                return Pressable(h, { onPress: Message.ViewChosen({ view: option.view }) })
                  .key(option.view)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'radio')
                  .prop('accessibilityLabel', option.label)
                  .prop('accessibilityState', { checked: on })
                  .style({ ...s.viewButton.view, ...(on ? s.viewButtonOn.view : {}) })
                  .children(
                    h.text
                      .style({
                        ...s.viewButton.text,
                        color: on ? theme.fg : theme.fgMuted,
                      })
                      .children(option.label),
                  );
              }),
            ),
        ),
      ),
      h.view.style(s.boardBody.view).children(
        ...(model.view === 'list'
          ? stages()
          : [
              Kanban(h, {
                key: `${id}-board`,
                label: title,
                columns: columns.map((c) => ({ id: c.id, title: c.label, items: c.cards })),
                getItemId: (card) => card.id,
                getItemLabel: (card) => card.name,
                renderItem: body,
                onMove: (move, next) => pipelineDropMessage(next, move),
              }),
            ]),
      ),
      h.text
        .prop('accessibilityLiveRegion', 'polite')
        .style({ ...s.status.view, ...s.status.text })
        .children(model.announce),
    );
  },
});

/**
 * A titled board of stage columns of cards, in a Kanban and a List view of the
 * same data. The Kanban view moves a card with the arrows on it; the List view
 * moves it with a button to the stage before or after. A filter box narrows
 * the cards by name, detail or note.
 */
export function PipelineBoard<M>(h: ThemedH<M>, options: PipelineBoardOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: pipelineBoardProps(options),
    onEmit: pipelineBoardEmit(options),
  });
}
