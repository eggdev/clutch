import { LayoutAnimation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxKanbanOptions } from '@repo/design-system/ui/ix-kanban-options';
import {
  adjacentKanbanColumn,
  applyKanbanLayout,
  ixKanbanEvents,
  ixKanbanMessage,
  ixKanbanSpec,
  moveKanbanItemTo,
  stepKanbanItem,
} from '@repo/design-system/ui/ix-kanban-state';
import { Icon } from '@repo/design-system/ui/native/icon';
import { ixKanban } from '@repo/design-system/ui/native/styles/ix-kanban';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';
import { ArrowLeft, ArrowRight, GripVertical } from 'lucide';

const IxKanbanControl = Native.component({
  ...ixKanbanSpec,
  reads: nativeThemeReads,
}).make({
  init: () => ({
    grabbedId: null,
    draggingId: null,
    overColumnId: null,
    snapshot: null,
    announcement: '',
  }),
  update: {
    Grab: ($, { itemId }) => ($.props.disabled ? $.model : $.evolve({ grabbedId: itemId })),
    Drop: ($) => $.evolve({ grabbedId: null, snapshot: null }),
    Cancel: ($) => $.evolve({ grabbedId: null, snapshot: null }),
    DragStart: ($, { itemId }) => $.evolve({ draggingId: itemId }),
    DragOver: ($, { columnId }) => $.evolve({ overColumnId: columnId }),
    DragEnd: ($) => $.evolve({ draggingId: null, overColumnId: null }),
    MoveCard: ($, { itemId, toColumnId, toIndex }) => {
      if ($.props.disabled) {
        return $.model;
      }
      const moved = moveKanbanItemTo($.props.columns, itemId, toColumnId, toIndex);
      if (!moved) {
        return $.model;
      }
      const next = $.emit(
        ixKanbanEvents.LayoutChanged({ columns: moved.layout, info: moved.info }),
      );
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
    },
    StepCard: ($, { itemId, direction }) => {
      if ($.props.disabled) {
        return $.model;
      }
      const moved = stepKanbanItem($.props.columns, itemId, direction);
      if (!moved) {
        return $.model;
      }
      const next = $.emit(
        ixKanbanEvents.LayoutChanged({ columns: moved.layout, info: moved.info }),
      );
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
    },
  },
  parts: (p) => ({
    moveButton: p.part(
      'view',
      (view, itemId: string, toColumnId: string, label: string, disabled: boolean) =>
        (disabled
          ? view
          : Pressable({ view }, { onPress: ixKanbanMessage.MoveCard({ itemId, toColumnId }) })
        )
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', label)
          .prop('accessibilityState', { disabled }),
    ),
  }),
});

export function IxKanban<M, T, R = never>(
  h: ThemedH<M>,
  options: IxKanbanOptions<M, T, Exclude<View.Content<M, R>, View.Text>>,
) {
  const styles = ixKanban(h.reads.theme);
  const disabled = options.disabled === true;
  const layout = options.columns.map((col) => ({
    id: col.id,
    title: col.title,
    itemIds: col.items.map(options.getItemId),
    disabled: col.disabled === true,
  }));

  return IxKanbanControl(h, {
    key: options.key,
    props: { columns: layout, disabled },
    onEmit: {
      LayoutChanged: ({ columns, info }) =>
        options.onColumnsChange(
          applyKanbanLayout(options.columns, columns, options.getItemId),
          info,
        ),
    },
    view: (parts) =>
      h.view
        .prop('accessibilityLabel', options.label ?? 'Kanban board')
        .style(styles.root.view)
        .children(
          h.view.style(styles.board.view).children(
            options.columns.map((column) => {
              const colDisabled = disabled || column.disabled === true;
              const prevCol = adjacentKanbanColumn(layout, column.id, -1);
              const nextCol = adjacentKanbanColumn(layout, column.id, 1);
              return h.view
                .key(column.id)
                .prop('accessibilityLabel', column.title)
                .style({
                  ...styles.column.view,
                  ...(colDisabled && styles.columnDisabled.view),
                })
                .children(
                  h.view
                    .style(styles.columnHeader.view)
                    .children(
                      h.view
                        .style(styles.columnTitleRow.view)
                        .children(
                          h.text.style(styles.columnTitle.text).children(column.title),
                          h.text.style(styles.columnCount.text).children(`${column.items.length}`),
                        ),
                    ),
                  h.view.style(styles.columnContent.view).children(
                    column.items.length === 0
                      ? h.text.style(styles.emptyHint.text).children('No items')
                      : column.items.map((item) => {
                          const itemId = options.getItemId(item);
                          const itemLabel = options.getItemLabel(item);
                          return h.view
                            .key(itemId)
                            .prop('accessibilityLabel', itemLabel)
                            .style(styles.card.view)
                            .children(
                              h.view.style(styles.cardRow.view).children(
                                h.view.style(styles.grip.view).children(
                                  Icon(h, {
                                    icon: GripVertical,
                                    size: 14,
                                    color: h.reads.theme.fgMuted,
                                  }),
                                ),
                                h.view
                                  .style(styles.cardBody.view)
                                  .children(options.renderItem(item)),
                              ),
                              h.view.style(styles.cardActions.view).children(
                                prevCol
                                  ? parts
                                      .moveButton(
                                        h.view,
                                        itemId,
                                        prevCol.id,
                                        `Move ${itemLabel} to ${prevCol.title}`,
                                        colDisabled,
                                      )
                                      .style({
                                        ...styles.moveButton.view,
                                        ...(colDisabled && styles.moveButtonDisabled.view),
                                      })
                                      .children(
                                        Icon(h, {
                                          icon: ArrowLeft,
                                          size: 12,
                                          color: h.reads.theme.fgMuted,
                                        }),
                                      )
                                  : null,
                                nextCol
                                  ? parts
                                      .moveButton(
                                        h.view,
                                        itemId,
                                        nextCol.id,
                                        `Move ${itemLabel} to ${nextCol.title}`,
                                        colDisabled,
                                      )
                                      .style({
                                        ...styles.moveButton.view,
                                        ...(colDisabled && styles.moveButtonDisabled.view),
                                      })
                                      .children(
                                        Icon(h, {
                                          icon: ArrowRight,
                                          size: 12,
                                          color: h.reads.theme.fgMuted,
                                        }),
                                      )
                                  : null,
                              ),
                            );
                        }),
                  ),
                );
            }),
          ),
        ),
  });
}
