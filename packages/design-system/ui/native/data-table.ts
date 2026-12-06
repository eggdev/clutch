import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { DataTableCell, DataTableOptions } from '@repo/design-system/ui/data-table-options';
import {
  DataTableMessage,
  dataTableRowKey,
  dataTableRows,
  dataTableSortIcon,
  dataTableSpec,
  dataTableState,
} from '@repo/design-system/ui/data-table-state';
import { Icon } from '@repo/design-system/ui/native/icon';
import { dataTable } from '@repo/design-system/ui/native/styles/data-table';
import { specialty } from '@repo/design-system/ui/native/styles/specialty-input';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Search, X } from 'lucide';

const TableState = Native.component(dataTableSpec).make({
  ...dataTableState,
  parts: (p, model) => ({
    model,
    sort: p.part('view', (view, key: string) =>
      Pressable({ view }, { onPress: DataTableMessage.SortedBy({ key }) }),
    ),
    search: p.part('input', (input) =>
      input.on('input', ({ value }) => DataTableMessage.Searched({ query: value })),
    ),
    clearSearch: p.part('view', (view) =>
      Pressable(
        { view },
        { onPress: DataTableMessage.Searched({ query: '' }), props: { hitSlop: 8 } },
      ),
    ),
    select: p.part('view', (view, key: string) =>
      Pressable({ view }, { onPress: DataTableMessage.Selected({ key }) }),
    ),
    goToPage: p.part('view', (view, page: number, disabled: boolean) =>
      Pressable(
        { view },
        {
          onPress: disabled ? undefined : DataTableMessage.ChangedPage({ page }),
          props: { disabled },
        },
      ),
    ),
  }),
});

export function DataTable<M, T extends Record<string, DataTableCell>>(
  h: ThemedH<M>,
  options: DataTableOptions<M, T, Native.NoTextInput<M, never>>,
) {
  return TableState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    view: (table) => {
      const { theme } = h.reads;
      const s = dataTable(theme);
      const searchStyle = specialty(theme);
      const { model } = table;
      const { query, shown, page, pages, rangeStart, rangeEnd, total } = dataTableRows(
        options.data,
        options.columns,
        model,
        options.pageSize ?? Math.max(1, options.data.length),
      );
      const paged = options.pageSize !== undefined;
      const showSearch = options.searchable === true;
      const showToolbar = showSearch || options.selectable === true;
      const showClear = model.query.length > 0;
      const prevDisabled = page === 0;
      const nextDisabled = page >= pages - 1;
      return h.view.style(s.root.view).children(
        showToolbar
          ? h.view.style(s.toolbar.view).children(
              showSearch
                ? h.view.style({ ...searchStyle.relative.view, ...s.search.view }).children(
                    table
                      .search(h.input)
                      .prop('accessibilityLabel', 'Search rows')
                      .prop('placeholder', 'Search rows…')
                      .prop('placeholderTextColor', searchStyle.input.placeholderTextColor)
                      .prop('returnKeyType', 'search')
                      .style({
                        ...searchStyle.input.view,
                        ...searchStyle.input.text,
                        ...searchStyle.search.view,
                        ...(showClear ? searchStyle.suffix.view : {}),
                      })
                      .value(model.query),
                    h.view
                      .prop('pointerEvents', 'none')
                      .prop('accessibilityElementsHidden', true)
                      .style({ ...searchStyle.adorn.view, ...searchStyle.left.view })
                      .children(Icon(h, { icon: Search, size: 16, color: theme.fgMuted })),
                    showClear
                      ? table
                          .clearSearch(h.view)
                          .prop('accessible', true)
                          .prop('accessibilityRole', 'button')
                          .prop('accessibilityLabel', 'Clear search')
                          .style({ ...searchStyle.adorn.view, ...searchStyle.right.view })
                          .children(Icon(h, { icon: X, size: 16, color: theme.fgMuted }))
                      : null,
                  )
                : null,
              options.selectable
                ? h.text.style(s.selection.text).children(`${model.selected.length} selected`)
                : null,
            )
          : null,
        h.view
          .prop('accessible', true)
          .prop('accessibilityRole', 'table')
          .prop('accessibilityLabel', 'Data table')
          .children(
            h.view
              .prop('accessibilityRole', 'row')
              .style({
                flexDirection: 'row',
                ...s.headRow.view,
                backgroundColor: theme.press,
                borderBottomColor: theme.line,
              })
              .children(
                options.selectable
                  ? h.view
                      .style(s.checkboxCell.view)
                      .children(h.text.style(s.head.text).children('Select'))
                  : null,
                ...options.columns.map((column) => {
                  const active = model.sortKey === column.key;
                  return column.sortable
                    ? table
                        .sort(h.view, column.key)
                        .key(column.key)
                        .prop('accessible', true)
                        .prop('accessibilityRole', 'button')
                        .prop('accessibilityLabel', column.header)
                        .style({
                          ...s.head.view,
                          ...s.sort.view,
                          flex: 1,
                          ...(column.align === 'end' ? { justifyContent: 'flex-end' } : {}),
                        })
                        .children(
                          h.text.style(s.head.text).children(column.header),
                          Icon(h, {
                            icon: dataTableSortIcon(active, model.sortDir),
                            size: 14,
                            color: theme.fgMuted,
                          }),
                        )
                    : h.view
                        .key(column.key)
                        .style({ ...s.head.view, flex: 1, justifyContent: 'center' })
                        .children(
                          h.text
                            .prop('accessibilityRole', 'columnheader')
                            .style({
                              ...s.head.text,
                              ...(column.align === 'end' ? { textAlign: 'right' } : {}),
                            })
                            .children(column.header),
                        );
                }),
              ),
            ...shown.map((row, index) => {
              const id = dataTableRowKey(row, options.columns, index);
              const checked = model.selected.includes(id);
              return h.view
                .key(id)
                .prop('accessibilityRole', 'row')
                .prop('accessibilityState', { selected: checked })
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  ...s.row.view,
                  borderBottomColor: theme.line,
                  ...(index === shown.length - 1 ? s.lastRow.view : {}),
                  ...(checked ? s.selected.view : {}),
                })
                .children(
                  options.selectable
                    ? table
                        .select(h.view, id)
                        .prop('accessible', true)
                        .prop('accessibilityRole', 'checkbox')
                        .prop('accessibilityLabel', checked ? `Deselect ${id}` : `Select ${id}`)
                        .prop('accessibilityState', { checked })
                        .style(s.checkboxCell.view)
                        .children(h.text.style(s.cell.text).children(checked ? '✓' : '○'))
                    : null,
                  ...options.columns.map((column) =>
                    h.view
                      .key(column.key)
                      .prop('accessibilityRole', 'cell')
                      .style({
                        ...s.cell.view,
                        flex: 1,
                        ...(column.align === 'end' ? { alignItems: 'flex-end' } : {}),
                      })
                      .children(
                        column.render
                          ? column.render(row[column.key], row)
                          : h.text
                              .style({
                                ...s.cell.text,
                                ...(column.emphasis ? { fontWeight: '500' } : {}),
                              })
                              .children(String(row[column.key] ?? '')),
                      ),
                  ),
                );
            }),
            shown.length === 0
              ? h.text
                  .style({ ...s.empty.view, ...s.empty.text })
                  .children(query ? 'No matching rows' : 'No data available')
              : null,
          ),
        paged
          ? h.view.style(s.footer.view).children(
              h.text.style(s.footer.text).children(`${rangeStart}–${rangeEnd} of ${total}`),
              h.view.style(s.pager.view).children(
                table
                  .goToPage(h.view, Math.max(0, page - 1), prevDisabled)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', 'Previous page')
                  .prop('accessibilityState', { disabled: prevDisabled })
                  .style({
                    ...s.pageButton.view,
                    ...(prevDisabled ? s.pageButtonDisabled.view : {}),
                  })
                  .children(h.text.style(s.pageButton.text).children('Previous')),
                table
                  .goToPage(h.view, Math.min(pages - 1, page + 1), nextDisabled)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', 'Next page')
                  .prop('accessibilityState', { disabled: nextDisabled })
                  .style({
                    ...s.pageButton.view,
                    ...(nextDisabled ? s.pageButtonDisabled.view : {}),
                  })
                  .children(h.text.style(s.pageButton.text).children('Next')),
              ),
            )
          : null,
      );
    },
  });
}
