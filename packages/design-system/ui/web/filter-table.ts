import type {
  FilterTableOptions,
  FilterTableTone,
} from '@repo/design-system/ui/filter-table-options';
import {
  filterTableBindings,
  filterTableChips,
  FilterTableMessage,
  filterTableSpec,
  filterTableState,
  filterTableStatusOf,
  filterTableVisibleRows,
  filterTableEmptyText,
} from '@repo/design-system/ui/filter-table-state';
import { filterTable } from '@repo/design-system/ui/styles/filter-table';
import { dataError } from '@repo/design-system/ui/web/internal/data-state';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import { SearchInput } from '@repo/design-system/ui/web/search-input';
import { Skeleton } from '@repo/design-system/ui/web/skeleton';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const cls = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const dotStyle: Record<FilterTableTone, typeof filterTable.dotNeutral> = {
  neutral: filterTable.dotNeutral,
  info: filterTable.dotInfo,
  success: filterTable.dotSuccess,
  warning: filterTable.dotWarning,
};
const pillStyle: Record<FilterTableTone, typeof filterTable.pillNeutral> = {
  neutral: filterTable.pillNeutral,
  info: filterTable.pillInfo,
  success: filterTable.pillSuccess,
  warning: filterTable.pillWarning,
};

const Control = Html.component(filterTableSpec).make({
  ...filterTableState,
  view: (h, model) => {
    const { label, columns, labels, className, status } = h.props;
    const visible = filterTableVisibleRows(h.props, model);
    const cell = (grow: number, primary: boolean) =>
      h.span
        .attr('role', 'cell')
        .class(cls(filterTable.cell, primary && filterTable.primary))
        .style({ flexGrow: String(grow) });
    if (status === 'error') {
      return h.div.class(cls(filterTable.root), className).children(
        dataError(h, {
          message: h.props.errorMessage === '' ? labels.error : h.props.errorMessage,
          retryLabel: labels.retry,
          onRetry: h.props.canRetry ? FilterTableMessage.Retried() : undefined,
        }),
      );
    }
    const loading = status === 'loading';
    const query = model.query.trim();
    return h.div.class(cls(filterTable.root), className).children(
      h.div.class(cls(filterTable.toolbar)).children(
        SearchInput(h, {
          value: model.query,
          attrs: { 'aria-label': labels.search, placeholder: labels.searchPlaceholder },
          onInput: (value) => FilterTableMessage.Searched({ query: value }),
          onClear: () => FilterTableMessage.Searched({ query: '' }),
        }),
        h.div
          .attrs({ role: 'group', 'aria-label': labels.filterBy })
          .class(cls(filterTable.chips))
          .children(
            filterTableChips(h.props).map((chip) => {
              const active = model.filter === chip.key;
              return h.button
                .key(chip.key)
                .attrs({ type: 'button', 'aria-pressed': active ? 'true' : 'false' })
                .class(cls(filterTable.chip, active && filterTable.active))
                .on('click', FilterTableMessage.ChoseFilter({ key: chip.key }))
                .children(
                  chip.tone === undefined
                    ? null
                    : h.span
                        .attr('aria-hidden', 'true')
                        .class(cls(filterTable.dot, dotStyle[chip.tone])),
                  chip.label,
                  h.span
                    .class(cls(filterTable.count, active && filterTable.countActive))
                    .children(String(chip.count)),
                );
            }),
          ),
      ),
      h.div
        .attrs({ role: 'region', 'aria-label': label, tabindex: '0' })
        .class(cls(filterTable.surface))
        .children(
          h.div
            .attrs({
              role: 'table',
              'aria-label': label,
              'aria-busy': loading ? 'true' : undefined,
            })
            .children(
              h.div
                .attr('role', 'row')
                .class(cls(filterTable.row, filterTable.heading))
                .children(
                  columns.map((column) =>
                    h.span
                      .key(column.id)
                      .attr('role', 'columnheader')
                      .class(cls(filterTable.cell))
                      .style({ flexGrow: String(column.grow) })
                      .children(column.label),
                  ),
                  h.span
                    .attr('role', 'columnheader')
                    .class(cls(filterTable.cell, filterTable.statusCell))
                    .children(labels.statusColumn),
                ),
              loading
                ? Array.from({ length: 4 }, (_, index) =>
                    h.div
                      .key(`skeleton-${index}`)
                      .attr('role', 'row')
                      .class(cls(filterTable.row))
                      .children(
                        h.span
                          .attr('role', 'cell')
                          .class(cls(filterTable.cell))
                          .children(
                            Skeleton(h, { className: cls(filterTable.skeleton) }),
                            index === 0
                              ? h.span.class(cls(a11y.hidden)).children(labels.loading)
                              : null,
                          ),
                      ),
                  )
                : visible.map((row) => {
                    const rowStatus = filterTableStatusOf(h.props, row.status);
                    return h.div
                      .key(row.id)
                      .attr('role', 'row')
                      .class(cls(filterTable.row))
                      .children(
                        columns.map((column, index) =>
                          cell(column.grow, index === 0)
                            .key(column.id)
                            .children(row.cells[column.id] ?? ''),
                        ),
                        h.span
                          .attr('role', 'cell')
                          .class(cls(filterTable.cell, filterTable.statusCell))
                          .children(
                            h.span
                              .class(cls(filterTable.pill, pillStyle[rowStatus.tone]))
                              .children(rowStatus.label),
                          ),
                      );
                  }),
            ),
          !loading && visible.length === 0
            ? h.div
                .class(cls(filterTable.empty))
                .children(filterTableEmptyText(h.props, labels, query))
            : null,
        ),
    );
  },
});

/**
 * A table of rows with a status: a search box, a chip per status with its
 * count, and the rows that pass both. The caller owns the rows and hears the
 * filter and the search.
 */
export function FilterTable<M>(h: Html.H<M>, options: FilterTableOptions<M>) {
  return Control(h, filterTableBindings(options));
}
