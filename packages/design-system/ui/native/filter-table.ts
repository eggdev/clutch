import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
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
import { SearchInput } from '@repo/design-system/ui/native/search-input';
import { filterTable } from '@repo/design-system/ui/native/styles/filter-table';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';

const Control = Native.component({ ...filterTableSpec, reads: nativeThemeReads }).make({
  ...filterTableState,
  view: (h, model) => {
    const { theme } = h.reads;
    const { rows, filters } = h.props;
    const s = filterTable(theme);
    const visible = filterTableVisibleRows(rows, model.filter, model.query);
    const dotColor: Record<FilterTableStatus, typeof s.dotTodo> = {
      todo: s.dotTodo,
      progress: s.dotProgress,
      done: s.dotDone,
    };
    const pillStyle: Record<FilterTableStatus, typeof s.pillTodo> = {
      todo: s.pillTodo,
      progress: s.pillProgress,
      done: s.pillDone,
    };
    return h.view.style(s.root.view).children(
      h.view.style(s.toolbar.view).children(
        SearchInput(h, {
          value: model.query,
          attrs: { 'aria-label': 'Search tasks', placeholder: 'Search tasks…' },
          onInput: (query) => FilterTableMessage.Searched({ query }),
          onClear: () => FilterTableMessage.Searched({ query: '' }),
        }),
        h.view
          .prop('accessibilityRole', 'tablist')
          .prop('accessibilityLabel', 'Filter by status')
          .style(s.chips.view)
          .children(
            ...filters.map((facet) => {
              const active = model.filter === facet.key;
              const statusDot = facet.key === 'all' ? undefined : dotColor[facet.key];
              const count = filterTableChipCount(facet, rows);
              return Pressable(h, {
                onPress: FilterTableMessage.ChoseFilter({ key: facet.key }),
              })
                .key(facet.key)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', facet.label)
                .prop('accessibilityState', { selected: active })
                .style({ ...s.chip.view, ...(active ? s.active.view : {}) })
                .children(
                  statusDot ? h.view.style({ ...s.dot.view, ...statusDot.view }) : null,
                  h.text
                    .style({ ...s.chip.text, ...(active ? s.active.text : {}) })
                    .children(facet.label),
                  h.view
                    .style({ ...s.count.view, ...(active ? s.countActive.view : {}) })
                    .children(
                      h.text
                        .style({ ...s.count.text, ...(active ? s.countActive.text : {}) })
                        .children(String(count)),
                    ),
                );
            }),
          ),
      ),
      h.view
        .prop('accessibilityRole', 'table')
        .prop('accessibilityLabel', 'Scrollable task table')
        .style(s.surface.view)
        .children(
          h.view
            .prop('accessibilityRole', 'row')
            .style({ ...s.row.view, ...s.heading.view })
            .children(
              h.text
                .prop('accessibilityRole', 'columnheader')
                .style({ ...s.task.view, ...s.heading.text })
                .children('Task name'),
              h.text
                .prop('accessibilityRole', 'columnheader')
                .style({ ...s.date.view, ...s.heading.text })
                .children('Date'),
              h.text
                .prop('accessibilityRole', 'columnheader')
                .style({ ...s.status.view, ...s.heading.text })
                .children('Status'),
              h.text
                .prop('accessibilityRole', 'columnheader')
                .style({ ...s.owner.view, ...s.heading.text })
                .children('Advisor'),
            ),
          ...visible.map((row) => {
            const pill = pillStyle[row.status];
            return h.view
              .key(row.task)
              .prop('accessibilityRole', 'row')
              .style(s.row.view)
              .children(
                h.text
                  .prop('accessibilityRole', 'cell')
                  .style({ ...s.task.view, ...s.task.text })
                  .children(row.task),
                h.text
                  .prop('accessibilityRole', 'cell')
                  .style({ ...s.date.view, ...s.date.text })
                  .children(row.date),
                h.view
                  .prop('accessibilityRole', 'cell')
                  .style(s.status.view)
                  .children(
                    h.view
                      .style({ ...s.pill.view, ...pill.view })
                      .children(
                        h.text
                          .style({ ...s.pill.text, ...pill.text })
                          .children(filterTableStatusLabels[row.status]),
                      ),
                  ),
                h.text
                  .prop('accessibilityRole', 'cell')
                  .style({ ...s.owner.view, ...s.owner.text })
                  .children(row.owner),
              );
          }),
          visible.length === 0
            ? h.text.style({ ...s.empty.view, ...s.empty.text }).children('No matching tasks')
            : null,
        ),
    );
  },
});

export function FilterTable<M>(h: ThemedH<M>, options: FilterTableOptions = {}) {
  return Control(h, filterTableBindings(options));
}
