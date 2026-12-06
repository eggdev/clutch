import type { RecordsTableOptions } from '@repo/design-system/ui/records-table-options';
import {
  defaultRecords,
  filterRecords,
  initialRecordsTableState,
  recordStrengths,
  recordsColumns,
  strengthLabel,
} from '@repo/design-system/ui/records-table-state';
import { recordsTable as s } from '@repo/design-system/ui/styles/records-table';
import { recordsTableWeb } from '@repo/design-system/ui/web/internal/records-table.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const cls = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

/** The records grid: a toolbar, a sticky header, selectable rows and a count footer. */
export const RecordsTable = <M>(h: Html.H<M>, options: RecordsTableOptions<M> = {}) => {
  const selected = options.selected ?? [];
  const rows = filterRecords(options.records ?? defaultRecords, {
    ...initialRecordsTableState,
    query: options.search ?? '',
    filter: options.filter ?? 'All',
    selected,
  });
  const cell = h.td.class(cls(s.cell));
  return h.div.class(cls(s.root), options.className).children(
    h.div.class(cls(s.toolbar)).children(
      h.input
        .attr('aria-label', 'Search records')
        .attr('placeholder', 'Search records')
        .attr('value', options.search ?? '')
        .class(cls(s.control))
        .on('input', ({ value }) => options.onSearch?.(value)),
      h.select
        .attr('aria-label', 'Filter by strength')
        .class(cls(s.control))
        .children(
          recordStrengths.map((value) =>
            h.option
              .key(value)
              .attr('value', value)
              .children(value === 'All' ? 'All strengths' : value),
          ),
        ),
      h.button
        .attr('type', 'button')
        .attr('aria-label', 'Bulk actions')
        .class(cls(s.action))
        .on('click', () => options.onAction?.('bulk'))
        .children(`Actions (${selected.length})`),
    ),
    h.div.class(cls(s.scroller)).children(
      h.table.class(cls(s.table, recordsTableWeb.table)).children(
        h.thead.children(
          h.tr.children(
            recordsColumns.map((label) =>
              h.th.key(label).class(cls(s.head, recordsTableWeb.head)).children(label),
            ),
          ),
        ),
        h.tbody.children(
          rows.length === 0 &&
            h.tr
              .key('empty')
              .children(
                h.td
                  .attr('colspan', String(recordsColumns.length))
                  .class(cls(s.cell, s.muted))
                  .style({ textAlign: 'center' })
                  .children('No matching records.'),
              ),
          rows.map((row) => {
            const isSelected = selected.includes(row.id);
            return h.tr
              .key(row.id)
              .class(cls(s.row, recordsTableWeb.row, isSelected && s.selected))
              .children(
                cell.children(
                  h.input
                    .attr('type', 'checkbox')
                    .attr('aria-label', `Select ${row.name}`)
                    .attr('checked', isSelected ? 'checked' : undefined)
                    .on('change', ({ checked }) => options.onSelect?.(row.id, checked)),
                  ' ',
                  row.name,
                ),
                cell.children(
                  row.tags.map((tag) => h.span.key(tag).class(cls(s.tag)).children(tag, ' ')),
                ),
                cell.children(row.last),
                cell.children(strengthLabel(row.strength)),
                cell.children(row.website ?? '—'),
              );
          }),
        ),
        h.tfoot.children(
          h.tr.children(
            h.td
              .attr('colspan', String(recordsColumns.length))
              .class(cls(s.cell, s.muted))
              .children(`${rows.length} records · Add calculation`),
          ),
        ),
      ),
    ),
  );
};
