import { dataTableLabels } from '@repo/design-system/ui/data-table-options';
import type { DataTableCell, DataTableOptions } from '@repo/design-system/ui/data-table-options';
import {
  DataTableMessage,
  dataTableAriaSort,
  dataTableRowKey,
  dataTableRows,
  dataTableSortIcon,
  dataTableSpec,
  dataTableState,
} from '@repo/design-system/ui/data-table-state';
import { fillLabel } from '@repo/design-system/ui/labels';
import { dataTable } from '@repo/design-system/ui/styles/data-table';
import { specialty } from '@repo/design-system/ui/styles/specialty-input';
import { Icon } from '@repo/design-system/ui/web/icon';
import { dataError } from '@repo/design-system/ui/web/internal/data-state';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import { Skeleton } from '@repo/design-system/ui/web/skeleton';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Search, X } from 'lucide';

const Control = Html.component(dataTableSpec).make({
  ...dataTableState,
  parts: (p, model) => ({
    ...model,
    sort: p.part('button', (button, key: string) =>
      button.on('click', DataTableMessage.SortedBy({ key })),
    ),
    search: p.part('input', (input) =>
      input.on('input', ({ value }) => DataTableMessage.Searched({ query: value })),
    ),
    clear: p.part('button', (button) =>
      button.on('click', DataTableMessage.Searched({ query: '' })),
    ),
    select: p.part('input', (input, key: string) =>
      input.on('change', () => DataTableMessage.Selected({ key })),
    ),
    goTo: p.part('button', (button, page: number) =>
      button.on('click', DataTableMessage.ChangedPage({ page })),
    ),
  }),
});
type Style = false | null | undefined | stylex.StaticStyles;
const styles = (...values: ReadonlyArray<Style>) => stylex.props(...values).className;

/**
 * A sortable table. Click a header to sort ascending, again for descending, a
 * third time to clear. `searchable`, `selectable` and `pageSize` add a search
 * field, a checkbox column and a pager; without them the table is the sorted
 * rows alone.
 */
export function DataTable<M, T extends Record<string, DataTableCell>>(
  h: Html.H<M>,
  options: DataTableOptions<M, T>,
) {
  const { columns, selectable } = options;
  const labels = { ...dataTableLabels, ...options.labels };
  const width = columns.length + (selectable === true ? 1 : 0);
  if (options.status === 'error') {
    return h.div.class(styles(dataTable.root), options.className).children(
      dataError(h, {
        message: options.errorMessage ?? labels.error,
        retryLabel: labels.retry,
        onRetry: options.onRetry?.(),
      }),
    );
  }
  const loading = options.status === 'loading';
  const footer = (
    table: Parameters<Parameters<typeof Control>[1]['view']>[0],
    rows: ReturnType<typeof dataTableRows>,
  ) =>
    h.div.class(styles(dataTable.footer)).children(
      h.span.children(
        fillLabel(labels.range, {
          start: rows.rangeStart,
          end: rows.rangeEnd,
          total: rows.total,
        }),
      ),
      h.div.class(styles(dataTable.pager)).children(
        table
          .goTo(h.button, Math.max(0, rows.page - 1))
          .attr('type', 'button')
          .attr('aria-label', labels.previousPage)
          .attr('disabled', rows.page === 0 ? 'disabled' : undefined)
          .class(styles(dataTable.pageButton, rows.page === 0 && dataTable.pageButtonDisabled))
          .children(labels.previous),
        table
          .goTo(h.button, Math.min(rows.pages - 1, rows.page + 1))
          .attr('type', 'button')
          .attr('aria-label', labels.nextPage)
          .attr('disabled', rows.page >= rows.pages - 1 ? 'disabled' : undefined)
          .class(
            styles(
              dataTable.pageButton,
              rows.page >= rows.pages - 1 && dataTable.pageButtonDisabled,
            ),
          )
          .children(labels.next),
      ),
    );
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    onEmit: {
      SortChanged: ({ key, direction }) => options.onSortChange?.({ key, direction }),
      SearchChanged: ({ query }) => options.onSearchChange?.(query),
      SelectionChanged: ({ keys }) => options.onSelectionChange?.(keys),
      PageChanged: ({ page }) => options.onPageChange?.(page),
    },
    view: (table) => {
      const paged = options.pageSize !== undefined;
      const rows = dataTableRows(
        options.data,
        columns,
        table,
        options.pageSize ?? Math.max(1, options.data.length),
      );
      const toolbar = options.searchable === true || selectable === true;
      const glyph = (key: string) => dataTableSortIcon(table.sortKey === key, table.sortDir);
      const skeletonRows = Array.from({ length: options.pageSize ?? 5 }, (_, index) =>
        h.tr.key(`skeleton-${index}`).children(
          h.td
            .attr('colspan', String(width))
            .class(styles(dataTable.cell))
            .children(
              Skeleton(h, { className: styles(dataTable.skeletonRow) }),
              index === 0 ? h.span.class(styles(a11y.hidden)).children(labels.loading) : null,
            ),
        ),
      );
      return h.div.class(styles(dataTable.root), options.className).children(
        toolbar
          ? h.div.class(styles(dataTable.toolbar)).children(
              options.searchable === true
                ? h.div.class(styles(dataTable.search)).children(
                    h.div.class(styles(specialty.relative)).children(
                      h.span
                        .attr('aria-hidden', 'true')
                        .class(styles(specialty.adorn, specialty.left))
                        .children(Icon(h, { icon: Search, size: 16 })),
                      table
                        .search(h.input)
                        .attr('aria-label', labels.search)
                        .attr('placeholder', labels.searchPlaceholder)
                        .value(table.query)
                        .class(
                          styles(
                            specialty.input,
                            specialty.search,
                            table.query !== '' && specialty.suffix,
                          ),
                        ),
                      table.query !== '' &&
                        table
                          .clear(h.button)
                          .attr('type', 'button')
                          .attr('aria-label', labels.clearSearch)
                          .class(styles(specialty.adorn, specialty.right))
                          .children(Icon(h, { icon: X, size: 16 })),
                    ),
                  )
                : null,
              selectable === true
                ? h.span
                    .attr('aria-live', 'polite')
                    .class(styles(dataTable.selection))
                    .children(fillLabel(labels.selected, { count: table.selected.length }))
                : null,
            )
          : null,
        h.div.class(styles(dataTable.scroll)).children(
          h.table
            .class(styles(dataTable.table))
            .attr('aria-label', options.label)
            .attr('aria-busy', loading ? 'true' : undefined)
            .children(
              h.thead.children(
                h.tr.class(styles(dataTable.headRow)).children(
                  ...(selectable === true
                    ? [
                        h.th
                          .attr('scope', 'col')
                          .class(styles(dataTable.head))
                          .children(labels.select),
                      ]
                    : []),
                  ...columns.map((col) =>
                    h.th
                      .key(col.key)
                      .attr('scope', 'col')
                      .attr(
                        'aria-sort',
                        dataTableAriaSort(table.sortKey === col.key, table.sortDir),
                      )
                      .class(
                        styles(dataTable.head, col.align === 'end' && dataTable.end),
                        col.className,
                      )
                      .children(
                        col.sortable
                          ? table
                              .sort(h.button, col.key)
                              .attr('type', 'button')
                              .attr('aria-label', col.header)
                              .class(styles(dataTable.sort))
                              .children(
                                col.header,
                                h.span
                                  .class(styles(dataTable.sortIcon))
                                  .children(Icon(h, { icon: glyph(col.key), size: 14 })),
                              )
                          : col.header,
                      ),
                  ),
                ),
              ),
              h.tbody.children(
                loading && skeletonRows,
                !loading &&
                  rows.shown.length > 0 &&
                  rows.shown.map((row, index) => {
                    const id = dataTableRowKey(row, columns, index, options.rowKey);
                    const checked = table.selected.includes(id);
                    return h.tr
                      .key(id)
                      .class(
                        styles(
                          dataTable.row,
                          checked && dataTable.selected,
                          index === rows.shown.length - 1 && dataTable.lastRow,
                        ),
                      )
                      .children(
                        selectable === true
                          ? h.td.class(styles(dataTable.checkboxCell)).children(
                              table
                                .select(h.input, id)
                                .attr('type', 'checkbox')
                                .attr('aria-label', fillLabel(labels.selectRow, { row: id }))
                                .attr('checked', checked ? 'checked' : undefined),
                            )
                          : null,
                        ...columns.map((col) =>
                          h.td
                            .key(col.key)
                            .class(
                              styles(
                                dataTable.cell,
                                col.align === 'end' && dataTable.end,
                                col.emphasis && dataTable.medium,
                              ),
                              col.className,
                            )
                            .children(
                              col.render
                                ? col.render(row[col.key], row)
                                : String(row[col.key] ?? ''),
                            ),
                        ),
                      );
                  }),
                !loading &&
                  rows.shown.length === 0 &&
                  h.tr.children(
                    h.td
                      .attr('colspan', String(width))
                      .class(styles(dataTable.empty))
                      .children(
                        rows.query
                          ? [
                              `${fillLabel(labels.noMatches, { query: table.query })} `,
                              table
                                .clear(h.button)
                                .attr('type', 'button')
                                .class(styles(dataTable.pageButton))
                                .children(labels.clearSearch),
                            ]
                          : labels.empty,
                      ),
                  ),
              ),
            ),
        ),
        paged ? footer(table, rows) : null,
      );
    },
  });
}
