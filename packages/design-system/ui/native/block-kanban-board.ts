import * as Native from '@effect/ui-native/Native';
import { KANBAN_COLUMNS, KANBAN_LANES } from '@repo/design-system/ui/block-kanban-board-data';
import type { KanbanCard } from '@repo/design-system/ui/block-kanban-board-data';
import type { BlockKanbanBoardOptions } from '@repo/design-system/ui/block-kanban-board-options';
import {
  BlockKanbanBoardMessage as Message,
  blockKanbanBoardSpec,
  blockKanbanBoardState,
  blockKanbanBoardView,
} from '@repo/design-system/ui/block-kanban-board-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Dialog } from '@repo/design-system/ui/native/dialog';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Input } from '@repo/design-system/ui/native/input';
import {
  nativeKanbanCard,
  nativeKanbanDialogContent,
  nativeKanbanModeSwitch,
} from '@repo/design-system/ui/native/internal/block-kanban-board-views';
import { IxKanban } from '@repo/design-system/ui/native/ix-kanban';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Plus } from 'lucide';

const Control = Native.component({ ...blockKanbanBoardSpec, reads: nativeThemeReads }).make({
  ...blockKanbanBoardState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = nativeMetrics.spacing;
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
        renderItem: (c: KanbanCard) =>
          nativeKanbanCard(h, theme, c, (id) => Message.Opened({ id })),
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
        ? h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: sp * 2 }).children(
            ...KANBAN_COLUMNS.map((col) =>
              Button(h, {
                variant: 'ghost',
                size: 'sm',
                onPress: Message.OpenedAdd({ status: col.id }),
              })
                .key(`add-btn-${col.id}`)
                .prop('accessibilityLabel', `Add to ${col.title}`)
                .children(
                  Icon(h, { icon: Plus, size: 14, color: theme.fgMuted }),
                  `Add to ${col.title}`,
                ),
            ),
          )
        : h.view.style({ flexDirection: 'column', gap: sp * 2 }).children(
            Input(h, {})
              .prop('accessibilityLabel', 'New card title')
              .prop('placeholder', 'Card title')
              .value(model.draft)
              .on('input', ({ value }) => Message.EditedDraft({ value })),
            h.view
              .style({ flexDirection: 'row', justifyContent: 'flex-end', gap: sp * 2 })
              .children(
                Button(h, {
                  variant: 'ghost',
                  size: 'sm',
                  onPress: Message.ClosedAdd(),
                }).children('Close'),
                Button(h, {
                  size: 'sm',
                  disabled: model.draft.trim() === '',
                  onPress: Message.Added(),
                })
                  .prop('accessibilityLabel', 'Add card')
                  .children('Add card'),
              ),
          );

    return h.view
      .prop('accessible', true)
      .prop('accessibilityLabel', 'Clinic app board')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: sp * 3,
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 4,
            borderBottomWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
          })
          .children(
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
              h.text.style(chrome.title.text).children('Clinic app board'),
              RollingNumber(h, {
                key: 'card-count',
                text: String(model.cards.length),
              }).style(chrome.subtitle.text),
              h.text.style(chrome.subtitle.text).children('cards'),
              model.notice === ''
                ? undefined
                : h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: 12,
                      color: theme.errorFg,
                    })
                    .children(model.notice),
            ),
            nativeKanbanModeSwitch(h, theme, model.mode, (mode) => Message.SwitchedMode({ mode })),
          ),
        h.view.style({ flexDirection: 'column', gap: sp * 3, padding: sp * 4 }).children(
          ...(model.mode === 'status'
            ? [renderBoard('status', null)]
            : KANBAN_LANES.flatMap((lane) => [
                h.text
                  .key(`lane-${lane.id}`)
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 12,
                    color: theme.fgMuted,
                    paddingTop: sp * 2,
                    borderTopWidth: 1,
                    borderStyle: 'solid',
                    borderColor: theme.line,
                  })
                  .children(lane.title),
                renderBoard(lane.id, lane.id === 'urgent'),
              ])),
          addBar,
        ),
        Dialog(h, {
          key: 'kanban-card-dialog',
          open: opened !== undefined,
          onClose: Message.Closed(),
          title: opened?.title ?? '',
          description: opened?.about ?? '',
          content: opened === undefined ? undefined : nativeKanbanDialogContent(h, theme, opened),
        }),
      );
  },
});

export function BlockKanbanBoard<M>(h: ThemedH<M>, options: BlockKanbanBoardOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
