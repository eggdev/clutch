import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { RecordsTableOptions } from '@repo/design-system/ui/records-table-options';
import {
  defaultRecords,
  filterRecords,
  initialRecordsTableState,
  recordsColumns,
  strengthLabel,
} from '@repo/design-system/ui/records-table-state';

const actions = ['All strengths', 'Strong', 'Weak', 'Very weak', 'No communication', 'Actions'];

/** The records grid: a toolbar, a header row and a row per record, scrolling sideways. */
export const RecordsTable = <M>(h: ThemedH<M>, options: RecordsTableOptions<M> = {}) => {
  const { theme } = h.reads;
  const rows = filterRecords(options.records ?? defaultRecords, {
    ...initialRecordsTableState,
    query: options.search ?? '',
    filter: options.filter ?? 'All',
    selected: options.selected ?? [],
  });
  const cell = { flex: 1, padding: 10 };
  const muted = { ...cell, color: theme.fgMuted };
  return h.view
    .style({
      borderWidth: 1,
      borderColor: theme.line,
      borderRadius: 12,
      overflow: 'hidden',
      backgroundColor: theme.surface,
    })
    .children(
      h.text.prop('accessibilityRole', 'search').children('Search records'),
      h.view
        .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 10 })
        .children(
          actions.map((label) =>
            h.text
              .key(label)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', label)
              .style({ color: theme.fg, padding: 8 })
              .children(label),
          ),
        ),
      h.scroll.horizontal().children(
        h.view.style({ minWidth: 700 }).children(
          h.view
            .style({ flexDirection: 'row', backgroundColor: theme.press })
            .children(
              recordsColumns.map((label) => h.text.key(label).style(muted).children(label)),
            ),
          rows.length === 0
            ? h.view
                .key('empty')
                .style({ borderBottomWidth: 1, borderBottomColor: theme.line })
                .children(
                  h.text.style({ ...muted, textAlign: 'center' }).children('No matching records.'),
                )
            : null,
          rows.map((row) =>
            h.view
              .key(row.id)
              .style({ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: theme.line })
              .children(
                h.text.style({ ...cell, color: theme.fg }).children(row.name),
                h.text.style(muted).children(row.tags.join(', ')),
                h.text.style(muted).children(row.last),
                h.text.style(muted).children(strengthLabel(row.strength)),
                h.text.style(muted).children(row.website ?? '—'),
              ),
          ),
        ),
      ),
    );
};
