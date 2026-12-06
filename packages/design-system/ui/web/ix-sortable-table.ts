import type { IxSortableTableOptions } from '@repo/design-system/ui/ix-sortable-table-options';
import {
  ariaSortState,
  currentIxSort,
  ixSortableEvents,
  ixSortableMessage,
  ixSortableSpec,
  ixSortStatusMessage,
  nextIxSort,
  orderIxSortableRows,
} from '@repo/design-system/ui/ix-sortable-table-state';
import { ixSortableTable } from '@repo/design-system/ui/styles/ix-sortable-table';
import { Icon } from '@repo/design-system/ui/web/icon';
import { ixDataWeb } from '@repo/design-system/ui/web/internal/ix-data.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ArrowUp, Check } from 'lucide';

const IxSortableTableControl = Html.component(ixSortableSpec).make({
  init: ($) => ({
    internal: $.props.defaultSort ?? null,
    marked: null,
    touched: false,
  }),
  update: {
    Toggled: ($, { columnId }) => {
      const controlled = $.props.sort !== undefined;
      const current = currentIxSort($.props, $.model);
      const next = nextIxSort(current, columnId, $.props.restoreOriginal);
      const draft = controlled
        ? $.evolve({ touched: true })
        : $.evolve({ internal: next, touched: true });
      return draft.emit(ixSortableEvents.SortChanged({ sort: next }));
    },
    MarkToggled: ($, { id }) => {
      const next = $.model.marked === id ? null : id;
      return $.evolve({ marked: next }).emit(ixSortableEvents.MarkChanged({ id: next }));
    },
  },
  parts: (p, model) => ({
    sort: currentIxSort(p.props, model),
    marked: model.marked,
    touched: model.touched,
    header: p.part('button', (button, columnId: string) =>
      button.on('click', ixSortableMessage.Toggled({ columnId })),
    ),
    mark: p.part('button', (button, id: string) =>
      button.on('click', ixSortableMessage.MarkToggled({ id })),
    ),
  }),
});

function formatCellFallback(raw: string | number | null | undefined): string {
  return raw === null || raw === undefined || raw === '' ? '—' : String(raw);
}

export function IxSortableTable<M, T, R = never>(
  h: Html.H<M>,
  options: IxSortableTableOptions<M, T, View.Content<M, R>>,
) {
  const rowHeight = options.rowHeight ?? 44;
  const markable = options.markable ?? false;
  const template =
    (markable ? '28px ' : '') +
    options.columns.map((column) => column.width ?? 'minmax(0, 1fr)').join(' ');

  return IxSortableTableControl(h, {
    key: options.key,
    props: {
      ...(options.sort === undefined ? {} : { sort: options.sort }),
      ...(options.defaultSort === undefined ? {} : { defaultSort: options.defaultSort }),
      restoreOriginal: true,
    },
    onEmit: {
      SortChanged: ({ sort }) => options.onSortChange?.(sort),
      MarkChanged: ({ id }) => options.onMarkChange?.(id),
    },
    view: (parts) => {
      const { marked, sort: current } = parts;
      const ordered = orderIxSortableRows(options.rows, options.columns, options.getRowId, current);
      const nameOf = (row: T) =>
        options.getRowLabel?.(row) ??
        String(options.columns[0]?.value?.(row) ?? options.getRowId(row));
      const statusMessage = ixSortStatusMessage(
        parts.touched,
        current,
        options.columns,
        options.rows.length,
      );

      return h.div
        .class(
          stylex.props(ixSortableTable.root, ixDataWeb.cardShadow).className,
          options.className,
        )
        .children(
          h.div
            .attrs({
              role: 'table',
              'aria-label': options.label,
              'aria-rowcount': String(options.rows.length + 1),
              'aria-colcount': String(options.columns.length + (markable ? 1 : 0)),
            })
            .children(
              h.div.attrs({ role: 'rowgroup' }).children(
                h.div
                  .attrs({ role: 'row', 'aria-rowindex': '1' })
                  .class(stylex.props(ixSortableTable.headerRow, ixDataWeb.tableGridRow).className)
                  .style({ gridTemplateColumns: template })
                  .children(
                    markable
                      ? h.div
                          .key('follow')
                          .attrs({ role: 'columnheader' })
                          .class(stylex.props(ixSortableTable.headerCell).className)
                          .children(
                            h.span
                              .class(stylex.props(ixDataWeb.srOnly).className)
                              .children('Follow'),
                          )
                      : null,
                    ...options.columns.map((column) => {
                      const state = ariaSortState(current, column.id);
                      const active = state !== 'none';
                      const end = column.align === 'end';
                      return h.div
                        .key(column.id)
                        .attrs({
                          role: 'columnheader',
                          'aria-sort': column.sortable === false ? undefined : state,
                        })
                        .class(stylex.props(ixSortableTable.headerCell).className)
                        .children(
                          column.sortable === false
                            ? h.span
                                .class(
                                  stylex.props(
                                    ixSortableTable.headerTextStatic,
                                    ixDataWeb.headerUppercase,
                                    ixDataWeb.truncate,
                                    end && ixDataWeb.headerAlignEnd,
                                  ).className,
                                )
                                .children(column.header)
                            : parts
                                .header(
                                  h.button
                                    .attrs({ type: 'button' })
                                    .class(
                                      stylex.props(
                                        ixSortableTable.headerButton,
                                        end && ixSortableTable.headerButtonEnd,
                                        ixDataWeb.interactive,
                                        ixDataWeb.focusRing,
                                        ixDataWeb.headerButtonHover,
                                      ).className,
                                    ),
                                  column.id,
                                )
                                .children(
                                  h.span
                                    .class(
                                      stylex.props(
                                        ixSortableTable.headerText,
                                        active && ixSortableTable.headerTextActive,
                                        ixDataWeb.headerUppercase,
                                        ixDataWeb.truncate,
                                      ).className,
                                    )
                                    .children(column.header),
                                  h.span
                                    .attrs({ 'aria-hidden': 'true' })
                                    .class(
                                      stylex.props(
                                        ixSortableTable.arrow,
                                        ixDataWeb.sortArrow,
                                        state === 'none' && ixDataWeb.sortArrowHidden,
                                        state === 'ascending' && ixDataWeb.sortArrowAsc,
                                        state === 'descending' && ixDataWeb.sortArrowDesc,
                                      ).className,
                                    )
                                    .children(Icon(h, { icon: ArrowUp, size: 11, strokeWidth: 2 })),
                                ),
                        );
                    }),
                  ),
              ),
              h.div
                .attrs({ role: 'rowgroup' })
                .class(
                  stylex.props(
                    ixSortableTable.body,
                    options.maxHeight !== undefined && ixDataWeb.tableBodyScroll,
                    options.maxHeight !== undefined && ixDataWeb.cappedScroll,
                  ).className,
                )
                .style(
                  options.maxHeight === undefined ? {} : { maxHeight: `${options.maxHeight}px` },
                )
                .children(
                  options.rows.length === 0
                    ? h.div
                        .key('empty')
                        .attrs({ role: 'row' })
                        .class(stylex.props(ixSortableTable.emptyRow).className)
                        .style({ height: `${rowHeight}px` })
                        .children(
                          h.span
                            .attrs({ role: 'cell' })
                            .class(stylex.props(ixSortableTable.cellSecondary).className)
                            .children('No rows'),
                        )
                    : null,
                  ...ordered.map(({ id, row, index }) => {
                    const isMarked = markable && marked === id;
                    return h.div
                      .key(id)
                      .attrs({
                        role: 'row',
                        'aria-rowindex': String(index + 2),
                        'aria-current': isMarked ? 'true' : undefined,
                      })
                      .class(
                        stylex.props(
                          ixSortableTable.row,
                          ixDataWeb.tableGridRow,
                          index > 0 && ixSortableTable.rowDivided,
                          isMarked && ixSortableTable.rowMarked,
                        ).className,
                      )
                      .style({ height: `${rowHeight}px`, gridTemplateColumns: template })
                      .children(
                        markable
                          ? h.div
                              .key('mark')
                              .attrs({ role: 'cell' })
                              .class(stylex.props(ixSortableTable.markCell).className)
                              .children(
                                parts
                                  .mark(
                                    h.button
                                      .attrs({
                                        type: 'button',
                                        'aria-pressed': isMarked ? 'true' : 'false',
                                      })
                                      .class(
                                        stylex.props(
                                          ixSortableTable.markButton,
                                          ixDataWeb.interactive,
                                          ixDataWeb.focusRing,
                                          isMarked && ixSortableTable.markButtonActive,
                                        ).className,
                                      ),
                                    id,
                                  )
                                  .children(
                                    h.span
                                      .class(stylex.props(ixDataWeb.srOnly).className)
                                      .children(`Follow ${nameOf(row)}`),
                                    Icon(h, { icon: Check, size: 11, strokeWidth: 2.2 }),
                                  ),
                              )
                          : null,
                        ...options.columns.map((column, colIndex) => {
                          const raw = column.value?.(row);
                          const content = column.cell ? column.cell(row) : formatCellFallback(raw);
                          return h.div
                            .key(column.id)
                            .attrs({ role: 'cell' })
                            .class(
                              stylex.props(
                                ixSortableTable.cell,
                                column.align === 'end' && ixSortableTable.cellEnd,
                                column.numeric && ixDataWeb.tabular,
                                ixDataWeb.truncate,
                                colIndex === 0
                                  ? ixSortableTable.cellPrimary
                                  : ixSortableTable.cellSecondary,
                              ).className,
                            )
                            .children(content);
                        }),
                      );
                  }),
                ),
            ),
          h.div
            .attrs({ role: 'status', 'aria-live': 'polite' })
            .class(stylex.props(ixDataWeb.srOnly).className)
            .children(statusMessage),
        );
    },
  });
}
