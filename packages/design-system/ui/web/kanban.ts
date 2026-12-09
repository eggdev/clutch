import type { KanbanOptions } from '@repo/design-system/ui/kanban-options';
import {
  adjacentKanbanColumn,
  applyKanbanLayout,
  kanbanEvents,
  kanbanMessage,
  kanbanSpec,
  moveKanbanItemTo,
  stepKanbanItem,
} from '@repo/design-system/ui/kanban-state';
import { kanban } from '@repo/design-system/ui/styles/kanban';
import { Icon } from '@repo/design-system/ui/web/icon';
import { ixListsWeb } from '@repo/design-system/ui/web/internal/ix-lists.stylex';
import { kanbanDnd } from '@repo/design-system/ui/web/internal/kanban-dnd';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ArrowLeft, ArrowRight, GripVertical } from 'lucide';

const KanbanControl = Html.component(kanbanSpec).make({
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
      return previous ? base.emit(kanbanEvents.LayoutChanged({ columns: previous })) : base;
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
      }).emit(kanbanEvents.LayoutChanged({ columns: moved.layout, info: moved.info }));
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
      }).emit(kanbanEvents.LayoutChanged({ columns: moved.layout, info: moved.info }));
    },
  },
  parts: (p, model) => ({
    grabbedId: model.grabbedId,
    draggingId: model.draggingId,
    overColumnId: model.overColumnId,
    announcement: model.announcement,
    hintId: p.id('hint'),
    root: p.part('div', (el) =>
      el.onMount(kanbanDnd({ disabled: p.props.disabled, grabbedId: model.grabbedId })),
    ),
    moveButton: p.part('button', (btn, itemId: string, toColumnId: string) =>
      btn.on('click', kanbanMessage.MoveCard({ itemId, toColumnId })),
    ),
  }),
});

export function Kanban<M, T, R = never>(
  h: Html.H<M>,
  options: KanbanOptions<M, T, View.Content<M, R>>,
) {
  const disabled = options.disabled === true;
  const layout = options.columns.map((col) => ({
    id: col.id,
    title: col.title,
    itemIds: col.items.map(options.getItemId),
    disabled: col.disabled === true,
  }));

  return KanbanControl(h, {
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
            .class(stylex.props(kanban.root).className, options.className),
        )
        .children(
          h.div
            .attr('data-slot', 'kanban-board')
            .class(stylex.props(kanban.board, ixListsWeb.kanbanBoardGrid).className)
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
                      kanban.column,
                      ixListsWeb.kanbanColumn,
                      isOver && kanban.columnOver,
                      colDisabled && kanban.columnDisabled,
                    ).className,
                  )
                  .children(
                    h.div
                      .class(stylex.props(kanban.columnHeader).className)
                      .children(
                        h.div
                          .class(stylex.props(kanban.columnTitleRow).className)
                          .children(
                            h.span
                              .class(stylex.props(kanban.columnTitle).className)
                              .children(column.title),
                            h.span
                              .class(stylex.props(kanban.columnCount, ixListsWeb.tabular).className)
                              .children(`${column.items.length}`),
                          ),
                      ),
                    h.div
                      .attr('data-slot', 'kanban-column-content')
                      .class(stylex.props(kanban.columnContent).className)
                      .children(
                        column.items.length === 0
                          ? h.div
                              .class(stylex.props(kanban.emptyHint).className)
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
                                    kanban.card,
                                    ixListsWeb.kanbanCard,
                                    (grabbed || dragging) && ixListsWeb.kanbanCardGrabbing,
                                    grabbed && kanban.cardActive,
                                    dragging && kanban.cardDragging,
                                  ).className,
                                )
                                .children(
                                  h.div.class(stylex.props(kanban.cardRow).className).children(
                                    h.span
                                      .attr('aria-hidden', 'true')
                                      .class(stylex.props(kanban.grip).className)
                                      .children(Icon(h, { icon: GripVertical, size: 14 })),
                                    h.div
                                      .class(stylex.props(kanban.cardBody).className)
                                      .children(options.renderItem(item)),
                                  ),
                                  h.div.class(stylex.props(kanban.cardActions).className).children(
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
                                                  kanban.moveButton,
                                                  ixListsWeb.actionButton,
                                                  colDisabled && kanban.moveButtonDisabled,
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
                                                  kanban.moveButton,
                                                  ixListsWeb.actionButton,
                                                  colDisabled && kanban.moveButtonDisabled,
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
