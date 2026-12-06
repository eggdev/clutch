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
import { ixKanban } from '@repo/design-system/ui/styles/ix-kanban';
import { Icon } from '@repo/design-system/ui/web/icon';
import { ixKanbanDnd } from '@repo/design-system/ui/web/internal/ix-kanban-dnd';
import { ixListsWeb } from '@repo/design-system/ui/web/internal/ix-lists.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ArrowLeft, ArrowRight, GripVertical } from 'lucide';

const IxKanbanControl = Html.component(ixKanbanSpec).make({
  init: () => ({
    grabbedId: null,
    draggingId: null,
    overColumnId: null,
    snapshot: null,
    announcement: '',
  }),
  update: {
    Grab: ($, { itemId }) =>
      $.props.disabled
        ? $.model
        : $.evolve({
            grabbedId: itemId,
            snapshot: $.props.columns,
            announcement: `Grabbed card ${itemId}. Use arrow keys to move, Space or Enter to drop, Escape to cancel.`,
          }),
    Drop: ($) =>
      $.evolve({
        grabbedId: null,
        snapshot: null,
        announcement: $.model.grabbedId ? `Dropped card ${$.model.grabbedId}.` : '',
      }),
    Cancel: ($) => {
      const previous = $.model.snapshot;
      const base = $.evolve({
        grabbedId: null,
        snapshot: null,
        announcement: 'Cancelled card move.',
      });
      return previous ? base.emit(ixKanbanEvents.LayoutChanged({ columns: previous })) : base;
    },
    DragStart: ($, { itemId }) =>
      $.evolve({
        draggingId: itemId,
        announcement: `Picked up card ${itemId}.`,
      }),
    DragOver: ($, { columnId }) => $.evolve({ overColumnId: columnId }),
    DragEnd: ($) =>
      $.evolve({
        draggingId: null,
        overColumnId: null,
      }),
    MoveCard: ($, { itemId, toColumnId, toIndex, keepGrabbed }) => {
      if ($.props.disabled) {
        return $.model;
      }
      const moved = moveKanbanItemTo($.props.columns, itemId, toColumnId, toIndex);
      if (!moved) {
        return $.model;
      }
      const targetTitle = $.props.columns.find((col) => col.id === toColumnId)?.title ?? toColumnId;
      return $.evolve({
        grabbedId: keepGrabbed ? $.model.grabbedId : null,
        announcement: `Moved card to ${targetTitle}, position ${moved.info.toIndex + 1}.`,
      }).emit(ixKanbanEvents.LayoutChanged({ columns: moved.layout, info: moved.info }));
    },
    StepCard: ($, { itemId, direction, keepGrabbed }) => {
      if ($.props.disabled) {
        return $.model;
      }
      const moved = stepKanbanItem($.props.columns, itemId, direction);
      if (!moved) {
        return $.model;
      }
      const targetTitle =
        $.props.columns.find((col) => col.id === moved.info.toColumnId)?.title ??
        moved.info.toColumnId;
      return $.evolve({
        grabbedId: keepGrabbed ? $.model.grabbedId : null,
        announcement: `Moved card to ${targetTitle}, position ${moved.info.toIndex + 1}.`,
      }).emit(ixKanbanEvents.LayoutChanged({ columns: moved.layout, info: moved.info }));
    },
  },
  parts: (p, model) => ({
    grabbedId: model.grabbedId,
    draggingId: model.draggingId,
    overColumnId: model.overColumnId,
    announcement: model.announcement,
    hintId: p.id('hint'),
    root: p.part('div', (el) =>
      el.onMount(ixKanbanDnd({ disabled: p.props.disabled, grabbedId: model.grabbedId })),
    ),
    moveButton: p.part('button', (btn, itemId: string, toColumnId: string) =>
      btn.on('click', ixKanbanMessage.MoveCard({ itemId, toColumnId })),
    ),
  }),
});

export function IxKanban<M, T, R = never>(
  h: Html.H<M>,
  options: IxKanbanOptions<M, T, View.Content<M, R>>,
) {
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
      parts
        .root(
          h.div
            .attrs({
              role: 'region',
              'aria-label': options.label ?? 'Kanban board',
              'data-slot': 'kanban',
            })
            .class(stylex.props(ixKanban.root).className, options.className),
        )
        .children(
          h.div
            .attr('data-slot', 'kanban-board')
            .class(stylex.props(ixKanban.board, ixListsWeb.kanbanBoardGrid).className)
            .children(
              options.columns.map((column) => {
                const colDisabled = disabled || column.disabled === true;
                const prevCol = adjacentKanbanColumn(layout, column.id, -1);
                const nextCol = adjacentKanbanColumn(layout, column.id, 1);
                const isOver = parts.overColumnId === column.id;
                return h.section
                  .key(column.id)
                  .attrs({
                    'aria-label': column.title,
                    'data-slot': 'kanban-column',
                    'data-value': column.id,
                    'data-disabled': colDisabled ? 'true' : undefined,
                  })
                  .class(
                    stylex.props(
                      ixKanban.column,
                      ixListsWeb.kanbanColumn,
                      isOver && ixKanban.columnOver,
                      colDisabled && ixKanban.columnDisabled,
                    ).className,
                  )
                  .children(
                    h.div
                      .class(stylex.props(ixKanban.columnHeader).className)
                      .children(
                        h.div
                          .class(stylex.props(ixKanban.columnTitleRow).className)
                          .children(
                            h.span
                              .class(stylex.props(ixKanban.columnTitle).className)
                              .children(column.title),
                            h.span
                              .class(
                                stylex.props(ixKanban.columnCount, ixListsWeb.tabular).className,
                              )
                              .children(`${column.items.length}`),
                          ),
                      ),
                    h.div
                      .attr('data-slot', 'kanban-column-content')
                      .class(stylex.props(ixKanban.columnContent).className)
                      .children(
                        column.items.length === 0
                          ? h.div
                              .class(stylex.props(ixKanban.emptyHint).className)
                              .children('No items')
                          : column.items.map((item) => {
                              const itemId = options.getItemId(item);
                              const itemLabel = options.getItemLabel(item);
                              const grabbed = parts.grabbedId === itemId;
                              const dragging = parts.draggingId === itemId;
                              return h.div
                                .key(itemId)
                                .attrs({
                                  role: 'group',
                                  tabindex: colDisabled ? '-1' : '0',
                                  'aria-roledescription': 'sortable card',
                                  'aria-label': itemLabel,
                                  'aria-describedby': parts.hintId,
                                  'aria-disabled': colDisabled ? 'true' : undefined,
                                  'data-grabbed': grabbed ? 'true' : 'false',
                                  'data-slot': 'kanban-item',
                                  'data-value': itemId,
                                  'data-disabled': colDisabled ? 'true' : undefined,
                                })
                                .class(
                                  stylex.props(
                                    ixKanban.card,
                                    ixListsWeb.kanbanCard,
                                    (grabbed || dragging) && ixListsWeb.kanbanCardGrabbing,
                                    grabbed && ixKanban.cardActive,
                                    dragging && ixKanban.cardDragging,
                                  ).className,
                                )
                                .children(
                                  h.div.class(stylex.props(ixKanban.cardRow).className).children(
                                    h.span
                                      .attr('aria-hidden', 'true')
                                      .class(stylex.props(ixKanban.grip).className)
                                      .children(Icon(h, { icon: GripVertical, size: 14 })),
                                    h.div
                                      .class(stylex.props(ixKanban.cardBody).className)
                                      .children(options.renderItem(item)),
                                  ),
                                  h.div
                                    .class(stylex.props(ixKanban.cardActions).className)
                                    .children(
                                      prevCol
                                        ? parts
                                            .moveButton(
                                              h.button
                                                .attrs({
                                                  type: 'button',
                                                  'aria-label': `Move ${itemLabel} to ${prevCol.title}`,
                                                  disabled: colDisabled ? '' : undefined,
                                                })
                                                .class(
                                                  stylex.props(
                                                    ixKanban.moveButton,
                                                    ixListsWeb.actionButton,
                                                    colDisabled && ixKanban.moveButtonDisabled,
                                                    colDisabled && ixListsWeb.actionButtonDisabled,
                                                  ).className,
                                                ),
                                              itemId,
                                              prevCol.id,
                                            )
                                            .children(Icon(h, { icon: ArrowLeft, size: 12 }))
                                        : null,
                                      nextCol
                                        ? parts
                                            .moveButton(
                                              h.button
                                                .attrs({
                                                  type: 'button',
                                                  'aria-label': `Move ${itemLabel} to ${nextCol.title}`,
                                                  disabled: colDisabled ? '' : undefined,
                                                })
                                                .class(
                                                  stylex.props(
                                                    ixKanban.moveButton,
                                                    ixListsWeb.actionButton,
                                                    colDisabled && ixKanban.moveButtonDisabled,
                                                    colDisabled && ixListsWeb.actionButtonDisabled,
                                                  ).className,
                                                ),
                                              itemId,
                                              nextCol.id,
                                            )
                                            .children(Icon(h, { icon: ArrowRight, size: 12 }))
                                        : null,
                                    ),
                                );
                            }),
                      ),
                  );
              }),
            ),
          h.span
            .id(parts.hintId)
            .class(stylex.props(ixListsWeb.srOnly).className)
            .children(
              'Drag cards between columns or press Space to grab, arrow keys to move, Space to drop, and Escape to cancel.',
            ),
          h.span
            .attrs({ role: 'status', 'aria-live': 'polite' })
            .class(stylex.props(ixListsWeb.srOnly).className)
            .children(parts.announcement),
        ),
  });
}
