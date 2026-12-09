import type { KanbanLabels, KanbanOptions } from '@repo/design-system/ui/kanban-options';
import { kanbanLabels } from '@repo/design-system/ui/kanban-options';
import type { KanbanLayout } from '@repo/design-system/ui/kanban-state';
import {
  adjacentKanbanColumn,
  applyKanbanLayout,
  kanbanAnnouncementText,
  kanbanLayout,
  kanbanMessage,
  kanbanSpec,
  kanbanState,
} from '@repo/design-system/ui/kanban-state';
import { fillLabel } from '@repo/design-system/ui/labels';
import { kanban } from '@repo/design-system/ui/styles/kanban';
import { Icon } from '@repo/design-system/ui/web/icon';
import { dataError } from '@repo/design-system/ui/web/internal/data-state';
import { kanbanDnd } from '@repo/design-system/ui/web/internal/kanban-dnd';
import { kanbanWeb as web } from '@repo/design-system/ui/web/internal/kanban.stylex';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import { Skeleton } from '@repo/design-system/ui/web/skeleton';
import { Spinner } from '@repo/design-system/ui/web/spinner';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ArrowLeft, ArrowRight, GripVertical } from 'lucide';

type Style = false | null | undefined | stylex.StaticStyles;
const css = (...parts: ReadonlyArray<Style>) => stylex.props(...parts).className;

const KanbanControl = Html.component(kanbanSpec).make({
  ...kanbanState,
  parts: (p, model) => ({
    grabbedId: model.grabbedId,
    draggingId: model.draggingId,
    overColumnId: model.overColumnId,
    announcement: model.announcement,
    draft: model.draft,
    hintId: p.id('hint'),
    root: p.part('div', (el) =>
      el.onMount(kanbanDnd({ disabled: p.props.disabled, grabbedId: model.grabbedId })),
    ),
    moveButton: p.part('button', (btn, itemId: string, toColumnId: string) =>
      btn.on('click', kanbanMessage.MoveCard({ itemId, toColumnId })),
    ),
  }),
});

const skeletonColumns = <M>(h: Html.H<M>, label: string) =>
  h.div
    .attrs({ role: 'status', 'aria-busy': 'true', 'aria-label': label })
    .class(css(kanban.board, web.boardGrid))
    .children(
      [3, 2, 1].map((cards, column) =>
        h.div
          .key(`skeleton-${column}`)
          .class(css(kanban.column))
          .children(
            Skeleton(h, { className: css(kanban.skeletonTitle) }),
            Array.from({ length: cards }, (_, card) =>
              Skeleton(h, { className: css(kanban.skeletonCard) }).key(`card-${card}`),
            ),
          ),
      ),
    );

type CardFlags = {
  readonly busy: boolean;
  readonly locked: boolean;
  readonly readOnly: boolean;
  readonly grabbed: boolean;
  readonly dragging: boolean;
};

const cardClass = (f: CardFlags) =>
  css(
    kanban.card,
    web.card,
    f.locked && !f.readOnly && web.cardLocked,
    f.readOnly && web.cardStatic,
    f.busy && kanban.cardPending,
    (f.grabbed || f.dragging) && web.cardGrabbing,
    f.grabbed && kanban.cardActive,
    f.dragging && kanban.cardDragging,
  );

/** A card's attributes: a sortable group the drag helper finds by `data-value`, or a plain group when read-only. */
const cardAttrs = (
  f: CardFlags,
  card: {
    readonly itemId: string;
    readonly itemLabel: string;
    readonly focusable: boolean;
    readonly role: string;
    readonly hintId: string;
  },
) =>
  ({
    role: 'group',
    tabindex: card.focusable ? '0' : '-1',
    'aria-roledescription': f.readOnly ? undefined : card.role,
    'aria-label': card.itemLabel,
    'aria-describedby': f.readOnly ? undefined : card.hintId,
    'aria-disabled': f.locked ? 'true' : undefined,
    'aria-busy': f.busy ? 'true' : undefined,
    'data-grabbed': f.grabbed ? 'true' : 'false',
    'data-slot': 'kanban-item',
    'data-value': card.itemId,
    'data-disabled': f.locked ? 'true' : undefined,
  }) as const;

/**
 * A board of columns of cards. Cards drag between and within columns; from
 * the keyboard, the arrow keys walk the cards, Space or Enter picks one up,
 * the arrow keys move it, Space or Enter drops it and Escape puts it back.
 * Each card also has buttons that move it to the column before or after.
 * The caller owns the columns: each move arrives as `onMove`.
 */
export function Kanban<M, T, R = never>(
  h: Html.H<M>,
  options: KanbanOptions<M, T, View.Content<M, R>>,
) {
  const labels: KanbanLabels = { ...kanbanLabels, ...options.labels };
  // With no `onMove` nothing could store a move: the board reads as a plain list of columns.
  const readOnly = options.onMove === undefined;
  const disabled = options.disabled === true || readOnly;
  const pending = options.pending ?? [];
  const layout = kanbanLayout(options.columns, options.getItemId);
  const names = new Map(
    options.columns.flatMap((column) =>
      column.items.map((item) => [options.getItemId(item), options.getItemLabel(item)] as const),
    ),
  );
  const nameOf = (id: string) => names.get(id) ?? id;
  // A held card shows where the keys put it; the drop saves it.
  const shown = (draft: KanbanLayout | null) => draft ?? layout;
  const columnsOf = (draft: KanbanLayout | null) =>
    applyKanbanLayout(options.columns, shown(draft), options.getItemId);
  const frame = h.div
    .attrs({ role: 'region', 'aria-label': options.label, 'data-slot': 'kanban' })
    .class(css(kanban.root), options.className);

  if (options.status === 'loading') {
    return frame.children(skeletonColumns(h, labels.loading));
  }
  if (options.status === 'error') {
    return frame.children(
      dataError(h, {
        message: options.errorMessage ?? labels.error,
        retryLabel: labels.retry,
        onRetry: options.onRetry?.(),
      }),
    );
  }

  return KanbanControl(h, {
    key: options.key,
    props: { columns: layout, disabled, pending },
    onEmit: {
      Moved: ({ columns, move }) =>
        options.onMove?.(move, applyKanbanLayout(options.columns, columns, options.getItemId)),
    },
    view: (parts) =>
      parts.root(frame).children(
        h.div
          .attr('data-slot', 'kanban-board')
          .class(css(kanban.board, web.boardGrid))
          .children(
            columnsOf(parts.draft).map((column) => {
              const columnDisabled = options.disabled === true || column.disabled === true;
              const columnLocked = columnDisabled || readOnly;
              const before = adjacentKanbanColumn(layout, column.id, -1);
              const after = adjacentKanbanColumn(layout, column.id, 1);
              const moveButton = (
                itemId: string,
                itemLabel: string,
                to: { readonly id: string; readonly title: string },
                locked: boolean,
                icon: typeof ArrowLeft,
              ) =>
                parts
                  .moveButton(
                    h.button
                      .attrs({
                        type: 'button',
                        'aria-label': fillLabel(labels.moveTo, {
                          item: itemLabel,
                          column: to.title,
                        }),
                        disabled: locked ? '' : undefined,
                      })
                      .class(
                        css(
                          kanban.moveButton,
                          web.moveButton,
                          locked && kanban.moveButtonDisabled,
                          locked && web.moveButtonDisabled,
                        ),
                      ),
                    itemId,
                    to.id,
                  )
                  .children(Icon(h, { icon, size: 14 }));

              return h.section
                .key(column.id)
                .attrs({
                  'aria-label': column.title,
                  'data-slot': 'kanban-column',
                  'data-value': column.id,
                  'data-disabled': columnDisabled ? 'true' : undefined,
                })
                .class(
                  css(
                    kanban.column,
                    web.column,
                    parts.overColumnId === column.id && kanban.columnOver,
                    columnDisabled && kanban.columnDisabled,
                  ),
                )
                .children(
                  h.div
                    .class(css(kanban.columnHeader))
                    .children(
                      h.span.class(css(kanban.columnTitle, web.wrap)).children(column.title),
                      h.span
                        .class(css(kanban.columnCount, web.tabular))
                        .children(String(column.items.length)),
                    ),
                  h.div
                    .attr('data-slot', 'kanban-column-content')
                    .class(css(kanban.columnContent))
                    .children(
                      column.items.length === 0
                        ? h.div.class(css(kanban.emptyHint)).children(labels.empty)
                        : column.items.map((item) => {
                            const itemId = options.getItemId(item);
                            const itemLabel = options.getItemLabel(item);
                            const busy = pending.includes(itemId);
                            const locked = columnLocked || busy;
                            const flags: CardFlags = {
                              busy,
                              locked,
                              readOnly,
                              grabbed: parts.grabbedId === itemId,
                              dragging: parts.draggingId === itemId,
                            };
                            return h.div
                              .key(itemId)
                              .attrs(
                                cardAttrs(flags, {
                                  itemId,
                                  itemLabel,
                                  focusable: !columnDisabled,
                                  role: labels.card,
                                  hintId: parts.hintId,
                                }),
                              )
                              .class(cardClass(flags))
                              .children(
                                h.div.class(css(kanban.cardRow)).children(
                                  readOnly
                                    ? null
                                    : h.span
                                        .attr('aria-hidden', 'true')
                                        .class(css(kanban.grip))
                                        .children(Icon(h, { icon: GripVertical, size: 14 })),
                                  h.div
                                    .class(css(kanban.cardBody))
                                    .children(options.renderItem(item)),
                                ),
                                readOnly || (before === null && after === null && !busy)
                                  ? null
                                  : h.div
                                      .class(css(kanban.cardActions))
                                      .children(
                                        flags.busy
                                          ? Spinner(h, { size: 'sm', label: labels.saving })
                                          : null,
                                        before === null
                                          ? null
                                          : moveButton(
                                              itemId,
                                              itemLabel,
                                              before,
                                              locked,
                                              ArrowLeft,
                                            ),
                                        after === null
                                          ? null
                                          : moveButton(
                                              itemId,
                                              itemLabel,
                                              after,
                                              locked,
                                              ArrowRight,
                                            ),
                                      ),
                              );
                          }),
                    ),
                );
            }),
          ),
        h.span.id(parts.hintId).class(css(a11y.hidden)).children(labels.hint),
        h.span
          .attrs({ role: 'status', 'aria-live': 'polite' })
          .class(css(a11y.hidden))
          .children(kanbanAnnouncementText(parts.announcement, labels, shown(parts.draft), nameOf)),
      ),
  });
}
