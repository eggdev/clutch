import { KANBAN_COLUMNS, KANBAN_LANES } from '@repo/design-system/ui/block-kanban-board-data';
import type { KanbanCard } from '@repo/design-system/ui/block-kanban-board-data';
import type { BlockKanbanBoardOptions } from '@repo/design-system/ui/block-kanban-board-options';
import {
  BlockKanbanBoardMessage as Message,
  blockKanbanBoardSpec,
  blockKanbanBoardState,
  blockKanbanBoardView,
} from '@repo/design-system/ui/block-kanban-board-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { Dialog } from '@repo/design-system/ui/web/dialog';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Input } from '@repo/design-system/ui/web/input';
import {
  kanbanCardView,
  kanbanDialogContent,
  kanbanModeSwitch,
} from '@repo/design-system/ui/web/internal/block-kanban-board-views';
import { blockKanbanBoardWeb as web } from '@repo/design-system/ui/web/internal/block-kanban-board.stylex';
import { IxKanban } from '@repo/design-system/ui/web/ix-kanban';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Plus } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockKanbanBoardSpec).make({
  ...blockKanbanBoardState,
  view: (h, model) => {
    const { opened, statusCount } = blockKanbanBoardView(model);

    const buildColumns = (urgentFilter: boolean | null) =>
      KANBAN_COLUMNS.map((col) => {
        const count = statusCount(col.id);
        const title =
          col.limit === undefined
            ? `${col.title} (${count})`
            : `${col.title} (${count}/${col.limit})`;
        const items = model.cards.filter(
          (c) => c.status === col.id && (urgentFilter === null || c.urgent === urgentFilter),
        );
        return { id: col.id, title, items };
      });

    const renderBoard = (keySuffix: string, urgentFilter: boolean | null) =>
      IxKanban(h, {
        key: `kanban-${keySuffix}`,
        label: 'Clinic app board',
        columns: buildColumns(urgentFilter),
        getItemId: (c: KanbanCard) => c.id,
        getItemLabel: (c: KanbanCard) => `${c.id}, ${c.title}`,
        renderItem: (c: KanbanCard) => kanbanCardView(h, c, (id) => Message.Opened({ id })),
        onColumnsChange: (next) =>
          Message.ColumnsChanged({
            layout: next.map((col) => ({
              id: col.id,
              ids: col.items.map((c) => c.id),
            })),
            urgent: urgentFilter,
          }),
      });

    const addBar =
      model.addIn === null
        ? h.div.class(css(web.addBar)).children(
            KANBAN_COLUMNS.map((col) =>
              Button(h, {
                variant: 'ghost',
                size: 'sm',
                onPress: Message.OpenedAdd({ status: col.id }),
              })
                .key(`add-btn-${col.id}`)
                .children(Icon(h, { icon: Plus, size: 14 }), `Add to ${col.title}`),
            ),
          )
        : h.form
            .class(css(web.addForm))
            .on('submit', Message.Added(), { preventDefault: true })
            .children(
              Input(h, {})
                .attr('aria-label', 'New card title')
                .attr('placeholder', 'Card title')
                .value(model.draft)
                .on('input', ({ value }: { readonly value: string }) =>
                  Message.EditedDraft({ value }),
                ),
              Button(h, {
                variant: 'ghost',
                size: 'sm',
                onPress: Message.ClosedAdd(),
              }).children('Close'),
              Button(h, {
                size: 'sm',
                disabled: model.draft.trim() === '',
                onPress: Message.Added(),
              }).children('Add card'),
            );

    return h.section
      .attr('role', 'region')
      .attr('aria-label', 'Clinic app board')
      .class(css(blockChrome.card))
      .children(
        h.header.class(css(web.header)).children(
          h.h2
            .class(css(web.headerTitleRow))
            .children(
              'Clinic app board',
              h.span
                .class(css(web.countMuted))
                .children(
                  RollingNumber(h, { key: 'card-count', text: String(model.cards.length) }),
                  ' cards',
                ),
              model.notice === ''
                ? ''
                : h.span
                    .key('notice')
                    .attr('role', 'status')
                    .class(css(web.noticeText))
                    .children(model.notice),
            ),
          kanbanModeSwitch(h, model.mode, (mode) => Message.SwitchedMode({ mode })),
        ),
        h.div
          .class(css(web.boardWrap))
          .children(
            model.mode === 'status'
              ? renderBoard('status', null)
              : KANBAN_LANES.flatMap((lane) => [
                  h.div.key(`lane-${lane.id}`).class(css(web.laneHeading)).children(lane.title),
                  renderBoard(lane.id, lane.id === 'urgent'),
                ]),
            addBar,
          ),
        Dialog(h, {
          key: 'kanban-card-dialog',
          open: opened !== undefined,
          onClose: Message.Closed(),
          title: opened?.title ?? '',
          description: opened?.about ?? '',
          ...(opened === undefined ? {} : { content: kanbanDialogContent(h, opened) }),
        }),
      );
  },
});

export function BlockKanbanBoard<M>(h: Html.H<M>, options: BlockKanbanBoardOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
