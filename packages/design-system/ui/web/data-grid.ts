import type { DataGridOptions } from '@repo/design-system/ui/data-grid-options';
import type { DataGridColumnProps, DataGridRowProps } from '@repo/design-system/ui/data-grid-state';
import {
  dataGridAriaSort,
  dataGridEmit,
  dataGridMessage,
  dataGridPage,
  dataGridProps,
  dataGridSortIcon,
  dataGridSpec,
  dataGridState,
  dataGridText,
  dataGridWindow,
} from '@repo/design-system/ui/data-grid-state';
import { fillLabel } from '@repo/design-system/ui/labels';
import { dataGrid } from '@repo/design-system/ui/styles/data-grid';
import { Icon } from '@repo/design-system/ui/web/icon';
import { dataError } from '@repo/design-system/ui/web/internal/data-state';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import { Select } from '@repo/design-system/ui/web/select';
import { Skeleton } from '@repo/design-system/ui/web/skeleton';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronLeft, ChevronRight } from 'lucide';

type Style = false | null | undefined | stylex.StaticStyles;
const styles = (...values: ReadonlyArray<Style>) => stylex.props(...values).className;

const Control = Html.component(dataGridSpec).make({
  ...dataGridState,
  view: (h, model) => {
    const { columns, pageSizes, label, className, labels, status } = h.props;
    const format = { locale: h.props.locale, currency: h.props.currency };
    const id = h.id('data-grid');
    const { visible, pages, page, range } = dataGridPage(h.props, model);
    const cell = (column: DataGridColumnProps, row: DataGridRowProps) => {
      const value = row[column.id];
      if (column.kind === 'stack') {
        return h.div
          .class(styles(dataGrid.stack))
          .children(
            h.span.class(styles(dataGrid.strong)).children(String(value ?? '')),
            column.secondary === ''
              ? ''
              : h.span.class(styles(dataGrid.muted)).children(String(row[column.secondary] ?? '')),
          );
      }
      if (column.kind === 'currency' || column.kind === 'number') {
        return h.span.class(styles(dataGrid.numeric)).children(dataGridText(column, value, format));
      }
      return dataGridText(column, value, format);
    };
    const pageButton = (key: string, ...extra: ReadonlyArray<Style>) =>
      h.button
        .key(key)
        .attr('type', 'button')
        .class(styles(dataGrid.pageButton, ...extra));

    if (status === 'error') {
      return h.div.class(styles(dataGrid.root), className).children(
        dataError(h, {
          message: h.props.errorMessage === '' ? labels.error : h.props.errorMessage,
          retryLabel: labels.retry,
          onRetry: h.props.canRetry ? dataGridMessage.Retried() : undefined,
        }),
      );
    }
    const loading = status === 'loading';
    return h.div.class(styles(dataGrid.root), className).children(
      h.div
        .attr('data-slot', 'data-grid')
        .class(styles(dataGrid.frame))
        .children(
          h.div.class(styles(dataGrid.scroll)).children(
            h.table
              .attr('aria-label', label)
              .attr('aria-busy', loading ? 'true' : undefined)
              .class(styles(dataGrid.table))
              .children(
                h.colgroup.children(
                  ...columns.map((c) =>
                    h.col.key(c.id).style(c.width > 0 ? { width: `${c.width}px` } : {}),
                  ),
                ),
                h.thead.children(
                  h.tr.children(
                    ...columns.map((c) =>
                      h.th
                        .key(c.id)
                        .attr('scope', 'col')
                        .attr('aria-sort', c.sortable ? dataGridAriaSort(c.id, model) : undefined)
                        .attr('data-col-id', c.id)
                        .class(styles(dataGrid.head))
                        .children(
                          c.sortable
                            ? h.div.class(styles(dataGrid.headBox, dataGrid.headBoxSort)).children(
                                h.button
                                  .attr('type', 'button')
                                  .class(styles(dataGrid.sort))
                                  .on('click', dataGridMessage.Sorted({ column: c.id }))
                                  .children(
                                    c.label,
                                    Icon(h, {
                                      icon: dataGridSortIcon[dataGridAriaSort(c.id, model)],
                                      size: 13,
                                    }),
                                  ),
                              )
                            : h.div.class(styles(dataGrid.headBox)).children(c.label),
                        ),
                    ),
                  ),
                ),
                h.tbody.children(
                  ...(loading
                    ? Array.from({ length: model.size }, (_, index) =>
                        h.tr.key(`${id}-skeleton-${index}`).children(
                          h.td
                            .attr('colspan', String(columns.length))
                            .class(styles(dataGrid.cell))
                            .children(
                              Skeleton(h, { className: styles(dataGrid.skeleton) }),
                              index === 0
                                ? h.span.class(styles(a11y.hidden)).children(labels.loading)
                                : null,
                            ),
                        ),
                      )
                    : []),
                  ...(!loading && visible.length === 0
                    ? [
                        h.tr
                          .key(`${id}-empty`)
                          .children(
                            h.td
                              .attr('colspan', String(columns.length))
                              .class(styles(dataGrid.cell, dataGrid.muted))
                              .style({ textAlign: 'center' })
                              .children(labels.empty),
                          ),
                      ]
                    : []),
                  ...(loading ? [] : visible).map((row, index) =>
                    h.tr
                      .key(`${id}-row-${String(row['id'])}`)
                      .attr('data-row-id', String(row['id']))
                      .class(styles(dataGrid.row))
                      .children(
                        ...columns.map((c) =>
                          h.td
                            .key(c.id)
                            .class(
                              styles(
                                dataGrid.cell,
                                index < visible.length - 1 && dataGrid.cellRule,
                              ),
                            )
                            .children(cell(c, row)),
                        ),
                      ),
                  ),
                ),
              ),
          ),
        ),
      h.div
        .attr('data-slot', 'data-grid-pagination')
        .class(styles(dataGrid.footer))
        .children(
          h.div.class(styles(dataGrid.footerRows)).children(
            h.div.class(styles(dataGrid.label)).children(labels.rowsPerPage),
            h.div.class(styles(dataGrid.selectBox)).children(
              Select(h, {
                key: `${id}-size`,
                value: String(model.size),
                onValueChange: (value) => dataGridMessage.ResizedPage({ size: Number(value) }),
                items: pageSizes.map((n) => ({ value: String(n), label: String(n) })),
                view: (s) => [
                  s.trigger({ size: 'sm', attrs: { 'aria-label': labels.rowsPerPage } }, s.value()),
                  s.content({}, ...pageSizes.map((n) => s.item({ value: String(n) }))),
                ],
              }),
            ),
          ),
          h.div.class(styles(dataGrid.footerPages)).children(
            h.div.attr('aria-live', 'polite').class(styles(dataGrid.range)).children(range),
            h.div.class(styles(dataGrid.pager)).children(
              pageButton('prev', dataGrid.pageIcon, page === 0 && dataGrid.pageDisabled)
                .attr('disabled', page === 0 ? '' : undefined)
                .on('click', dataGridMessage.WentTo({ page: page - 1 }))
                .children(
                  h.span.class(styles(a11y.hidden)).children(labels.previousPage),
                  Icon(h, { icon: ChevronLeft, size: 16 }),
                ),
              ...dataGridWindow(page, pages).map((p) =>
                pageButton(`page-${p}`, p === page && dataGrid.pageCurrent)
                  .attr('aria-label', fillLabel(labels.goToPage, { page: p + 1 }))
                  .attr('aria-current', p === page ? 'page' : undefined)
                  .on('click', dataGridMessage.WentTo({ page: p }))
                  .children(String(p + 1)),
              ),
              pageButton('next', dataGrid.pageIcon, page >= pages - 1 && dataGrid.pageDisabled)
                .attr('disabled', page >= pages - 1 ? '' : undefined)
                .on('click', dataGridMessage.WentTo({ page: page + 1 }))
                .children(
                  h.span.class(styles(a11y.hidden)).children(labels.nextPage),
                  Icon(h, { icon: ChevronRight, size: 16 }),
                ),
            ),
          ),
        ),
    );
  },
});

/**
 * A table with sortable column headers and pagination. A header button cycles
 * ascending, descending, off; the footer picks rows per page and walks the pages.
 */
export function DataGrid<M>(h: Html.H<M>, options: DataGridOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: dataGridProps(options),
    onEmit: dataGridEmit(options),
  });
}
