import { LayoutAnimation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { KanbanLabels, KanbanOptions } from '@repo/design-system/ui/kanban-options';
import { kanbanLabels } from '@repo/design-system/ui/kanban-options';
import {
  adjacentKanbanColumn,
  applyKanbanLayout,
  kanbanLayout,
  kanbanMessage,
  kanbanSpec,
  kanbanState,
} from '@repo/design-system/ui/kanban-state';
import { fillLabel } from '@repo/design-system/ui/labels';
import { Icon } from '@repo/design-system/ui/native/icon';
import { dataError } from '@repo/design-system/ui/native/internal/data-state';
import { Spinner } from '@repo/design-system/ui/native/spinner';
import { kanban } from '@repo/design-system/ui/native/styles/kanban';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';
import { ArrowLeft, ArrowRight, GripVertical } from 'lucide';

/** Grows a move button's touch area to 44pt around its 28pt face. */
const moveHitSlop = { top: 8, bottom: 8, left: 8, right: 8 };

const KanbanControl = Native.component({
  ...kanbanSpec,
  reads: nativeThemeReads,
}).make({
  init: kanbanState.init,
  update: {
    ...kanbanState.update,
    MoveCard: ($, payload) => {
      const next = kanbanState.update.MoveCard($, payload);
      return $.reads.theme.reducedMotion || !('viewTransition' in next)
        ? next
        : next.viewTransition([LayoutAnimation.spring]);
    },
    StepCard: ($, payload) => {
      const next = kanbanState.update.StepCard($, payload);
      return $.reads.theme.reducedMotion || !('viewTransition' in next)
        ? next
        : next.viewTransition([LayoutAnimation.spring]);
    },
  },
  parts: (p) => ({
    moveButton: p.part(
      'view',
      (view, itemId: string, toColumnId: string, label: string, disabled: boolean) =>
        (disabled
          ? view
          : Pressable(
              { view },
              {
                onPress: kanbanMessage.MoveCard({ itemId, toColumnId }),
                props: { hitSlop: moveHitSlop },
              },
            )
        )
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', label)
          .prop('accessibilityState', { disabled }),
    ),
  }),
});

const skeletonColumns = <M>(h: ThemedH<M>, label: string) => {
  const styles = kanban(h.reads.theme);
  return h.view
    .prop('accessible', true)
    .prop('accessibilityRole', 'progressbar')
    .prop('accessibilityLabel', label)
    .prop('accessibilityState', { busy: true })
    .style(styles.board.view)
    .children(
      [3, 2, 1].map((cards, column) =>
        h.view
          .key(`skeleton-${column}`)
          .style(styles.column.view)
          .children(
            h.view.style(styles.skeletonTitle.view),
            Array.from({ length: cards }, (_, card) =>
              h.view.key(`card-${card}`).style(styles.skeletonCard.view),
            ),
          ),
      ),
    );
};

/**
 * A board of columns of cards. Each card has buttons that move it to the
 * column before or after. The caller owns the columns: each move arrives as
 * `onMove`.
 */
export function Kanban<M, T, R = never>(
  h: ThemedH<M>,
  options: KanbanOptions<M, T, Exclude<View.Content<M, R>, View.Text>>,
) {
  const styles = kanban(h.reads.theme);
  const labels: KanbanLabels = { ...kanbanLabels, ...options.labels };
  // With no `onMove` nothing could store a move, so the board is read-only.
  const readOnly = options.onMove === undefined;
  const disabled = options.disabled === true || readOnly;
  const pending = options.pending ?? [];
  const layout = kanbanLayout(options.columns, options.getItemId);
  const frame = h.view.prop('accessibilityLabel', options.label).style(styles.root.view);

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
      frame.children(
        h.view.style(styles.board.view).children(
          options.columns.map((column) => {
            const columnDisabled = options.disabled === true || column.disabled === true;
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
                  h.view,
                  itemId,
                  to.id,
                  fillLabel(labels.moveTo, { item: itemLabel, column: to.title }),
                  locked,
                )
                .style({
                  ...styles.moveButton.view,
                  ...(locked && styles.moveButtonDisabled.view),
                })
                .children(Icon(h, { icon, size: 14, color: h.reads.theme.fgMuted }));

            return h.view
              .key(column.id)
              .prop('accessibilityLabel', column.title)
              .style({
                ...styles.column.view,
                ...(columnDisabled && styles.columnDisabled.view),
              })
              .children(
                h.view
                  .style(styles.columnHeader.view)
                  .children(
                    h.text
                      .style({ ...styles.columnTitle.view, ...styles.columnTitle.text })
                      .children(column.title),
                    h.text.style(styles.columnCount.text).children(String(column.items.length)),
                  ),
                h.view.style(styles.columnContent.view).children(
                  column.items.length === 0
                    ? h.text.style(styles.emptyHint.text).children(labels.empty)
                    : column.items.map((item) => {
                        const itemId = options.getItemId(item);
                        const itemLabel = options.getItemLabel(item);
                        const busy = pending.includes(itemId);
                        const locked = columnDisabled || readOnly || busy;
                        return h.view
                          .key(itemId)
                          .prop('accessibilityLabel', itemLabel)
                          .prop('accessibilityState', { busy, disabled: locked })
                          .style({ ...styles.card.view, ...(busy && styles.cardPending.view) })
                          .children(
                            h.view.style(styles.cardRow.view).children(
                              readOnly
                                ? null
                                : h.view.style(styles.grip.view).children(
                                    Icon(h, {
                                      icon: GripVertical,
                                      size: 14,
                                      color: h.reads.theme.fgMuted,
                                    }),
                                  ),
                              h.view.style(styles.cardBody.view).children(options.renderItem(item)),
                            ),
                            readOnly || (before === null && after === null)
                              ? null
                              : h.view
                                  .style(styles.cardActions.view)
                                  .children(
                                    busy ? Spinner(h, { size: 'sm', label: labels.saving }) : null,
                                    before === null
                                      ? null
                                      : moveButton(itemId, itemLabel, before, locked, ArrowLeft),
                                    after === null
                                      ? null
                                      : moveButton(itemId, itemLabel, after, locked, ArrowRight),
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
