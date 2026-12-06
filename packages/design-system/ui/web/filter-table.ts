import type {
  FilterTableOptions,
  FilterTableStatus,
} from '@repo/design-system/ui/filter-table-options';
import {
  filterTableBindings,
  filterTableChipCount,
  FilterTableMessage,
  filterTableSpec,
  filterTableState,
  filterTableStatusLabels,
  filterTableVisibleRows,
} from '@repo/design-system/ui/filter-table-state';
import { filterTable } from '@repo/design-system/ui/styles/filter-table';
import { SearchInput } from '@repo/design-system/ui/web/search-input';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const cls = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const dotStyle = {
  todo: filterTable.dotTodo,
  progress: filterTable.dotProgress,
  done: filterTable.dotDone,
} as const;

const pillStyle: Record<FilterTableStatus, typeof filterTable.pillTodo> = {
  todo: filterTable.pillTodo,
  progress: filterTable.pillProgress,
  done: filterTable.pillDone,
};

const Control = Html.component(filterTableSpec).make({
  ...filterTableState,
  view: (h, model) => {
    const { rows, filters, className } = h.props;
    const visible = filterTableVisibleRows(rows, model.filter, model.query);
    return h.div.class(cls(filterTable.root), className).children(
      h.div.class(cls(filterTable.toolbar)).children(
        SearchInput(h, {
          value: model.query,
          attrs: { 'aria-label': 'Search tasks', placeholder: 'Search tasks…' },
          onInput: (query) => FilterTableMessage.Searched({ query }),
          onClear: () => FilterTableMessage.Searched({ query: '' }),
        }),
        h.div
          .attrs({ role: 'group', 'aria-label': 'Filter by status' })
          .class(cls(filterTable.chips))
          .children(
            filters.map((facet) => {
              const active = model.filter === facet.key;
              const statusDot = facet.key === 'all' ? undefined : dotStyle[facet.key];
              const count = filterTableChipCount(facet, rows);
              return h.button
                .key(facet.key)
                .attrs({ type: 'button', 'aria-pressed': active ? 'true' : 'false' })
                .class(cls(filterTable.chip, active && filterTable.active))
                .on('click', FilterTableMessage.ChoseFilter({ key: facet.key }))
                .children(
                  facet.dot || statusDot
                    ? h.span
                        .attr('aria-hidden', 'true')
                        .class(cls(filterTable.dot, !facet.dot && statusDot))
                        .style(facet.dot ? { backgroundColor: facet.dot } : {})
                    : null,
                  facet.label,
                  h.span
                    .class(cls(filterTable.count, active && filterTable.countActive))
                    .children(String(count)),
                );
            }),
          ),
      ),
      h.div
        .attrs({ role: 'region', 'aria-label': 'Scrollable task table', tabindex: '0' })
        .class(cls(filterTable.surface))
        .children(
          h.div.attrs({ role: 'table', 'aria-label': 'Tasks' }).children(
            h.div
              .attr('role', 'row')
              .class(cls(filterTable.row, filterTable.heading))
              .children(
                h.span
                  .attr('role', 'columnheader')
                  .class(cls(filterTable.task))
                  .children('Task name'),
                h.span.attr('role', 'columnheader').class(cls(filterTable.date)).children('Date'),
                h.span
                  .attr('role', 'columnheader')
                  .class(cls(filterTable.status))
                  .children('Status'),
                h.span
                  .attr('role', 'columnheader')
                  .class(cls(filterTable.owner))
                  .children('Advisor'),
              ),
            visible.map((row) =>
              h.div
                .key(row.task)
                .attr('role', 'row')
                .class(cls(filterTable.row))
                .children(
                  h.span.attr('role', 'cell').class(cls(filterTable.task)).children(row.task),
                  h.span.attr('role', 'cell').class(cls(filterTable.date)).children(row.date),
                  h.span
                    .attr('role', 'cell')
                    .class(cls(filterTable.status))
                    .children(
                      h.span
                        .class(cls(filterTable.pill, pillStyle[row.status]))
                        .children(filterTableStatusLabels[row.status]),
                    ),
                  h.span.attr('role', 'cell').class(cls(filterTable.owner)).children(row.owner),
                ),
            ),
          ),
          visible.length === 0
            ? h.div.class(cls(filterTable.empty)).children('No matching tasks')
            : null,
        ),
    );
  },
});

export function FilterTable<M>(h: Html.H<M>, options: FilterTableOptions = {}) {
  return Control(h, filterTableBindings(options));
}
