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
import { workspaceViews as styles } from '@repo/design-system/ui/styles/workspace-views';
import { Icon } from '@repo/design-system/ui/web/icon';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import { workspaceViewsWeb as web } from '@repo/design-system/ui/web/internal/workspace-views.stylex';
import { Kanban } from '@repo/design-system/ui/web/kanban';
import { SearchInput } from '@repo/design-system/ui/web/search-input';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowLeft, ArrowRight } from 'lucide';

type Style = false | null | undefined | stylex.StaticStyles;
const css = (...parts: ReadonlyArray<Style>) => stylex.props(...parts).className;

const Control = Html.component(pipelineBoardSpec).make({
  ...pipelineBoardState,
  view: (h, model) => {
    const { title, description, label, className } = h.props;
    const id = h.id('pipeline');
    const columns = pipelineVisible(h.props, model);
    const list = model.view === 'list';

    const body = (card: PipelineCardProps) =>
      h.span
        .class(css(styles.cardBody))
        .children(
          h.span.class(css(styles.cardName)).children(card.name),
          card.detail === '' ? null : h.span.class(css(styles.cardMeta)).children(card.detail),
          card.age === ''
            ? null
            : h.span.class(css(styles.cardMeta, web.tabular)).children(card.age),
          card.note === '' ? null : h.span.class(css(styles.cardMeta)).children(card.note),
        );

    const step = (card: PipelineCardProps, to: string, delta: number, icon: typeof ArrowLeft) =>
      h.button
        .key(`${card.id}-${delta}`)
        .attrs({ type: 'button', 'aria-label': `Move ${card.name} to ${to}` })
        .class(css(styles.moveButton, web.control))
        .on('click', Message.Stepped({ id: card.id, delta }))
        .children(Icon(h, { icon, size: 14 }));

    const stages = () =>
      columns.map((column, index) =>
        h.section
          .key(column.id)
          .attr('aria-label', `${column.label}, ${column.cards.length} cards`)
          .class(css(styles.stage))
          .children(
            h.header
              .class(css(styles.stageHeader))
              .children(
                h.h3.class(css(styles.stageTitle)).children(column.label),
                h.span
                  .class(css(styles.stageCount, web.tabular))
                  .children(String(column.cards.length)),
              ),
            column.cards.length === 0
              ? h.p.class(css(styles.cardMeta)).children('No cards')
              : column.cards.map((card) =>
                  h.div
                    .key(card.id)
                    .class(css(styles.card))
                    .children(
                      body(card),
                      h.span
                        .class(css(styles.cardActions))
                        .children(
                          columns[index - 1] === undefined
                            ? null
                            : step(card, columns[index - 1]?.label ?? '', -1, ArrowLeft),
                          columns[index + 1] === undefined
                            ? null
                            : step(card, columns[index + 1]?.label ?? '', 1, ArrowRight),
                        ),
                    ),
                ),
          ),
      );

    return h.div.class(css(styles.board), className).children(
      h.div.class(css(styles.boardHeader)).children(
        h.div.children(
          h.p.class(css(styles.boardTitle)).children(title),
          description === '' ? null : h.p.class(css(styles.boardDescription)).children(description),
        ),
        h.div.class(css(styles.boardControls)).children(
          h.div.class(css(styles.boardSearch)).children(
            SearchInput(h, {
              value: model.query,
              attrs: { 'aria-label': 'Filter cards', placeholder: 'Filter cards…' },
              onInput: (query) => Message.Searched({ query }),
              onClear: () => Message.Searched({ query: '' }),
            }),
          ),
          h.div
            .attrs({ role: 'radiogroup', 'aria-label': label })
            .class(css(styles.viewSwitch))
            .children(
              pipelineViews.map((option) =>
                h.button
                  .key(option.view)
                  .attrs({
                    type: 'button',
                    role: 'radio',
                    'aria-checked': model.view === option.view ? 'true' : 'false',
                  })
                  .class(
                    css(
                      styles.viewButton,
                      web.control,
                      model.view === option.view && styles.viewButtonOn,
                    ),
                  )
                  .on('click', Message.ViewChosen({ view: option.view }))
                  .children(option.label),
              ),
            ),
        ),
      ),
      h.div.class(css(styles.boardBody, web.boardScroll)).children(
        ...(list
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
      h.div
        .attrs({ role: 'status', 'aria-live': 'polite' })
        .class(css(a11y.hidden))
        .children(model.announce),
    );
  },
});

/**
 * A titled board of stage columns of cards, in a Kanban and a List view of the
 * same data. Cards drag between and within stages; from the keyboard, Space or
 * Enter picks a card up, the arrow keys move it, and Space or Enter drops it.
 * The List view moves a card with a button to the stage before or after it. A
 * filter box narrows the cards by name, detail or note.
 */
export function PipelineBoard<M>(h: Html.H<M>, options: PipelineBoardOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: pipelineBoardProps(options),
    onEmit: pipelineBoardEmit(options),
  });
}
