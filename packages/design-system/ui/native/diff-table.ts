import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { DiffCells, DiffTableOptions } from '@repo/design-system/ui/diff-table-options';
import {
  DiffTableMessage,
  isTinted,
  showsAdded,
  tableProps,
  tableSpec,
  tableState,
} from '@repo/design-system/ui/diff-table-state';
import { diffTable } from '@repo/design-system/ui/native/styles/diff-table';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const widths = ['34%', '30%', '36%'] as const;

const Control = Native.component({ ...tableSpec, reads: nativeThemeReads }).make({
  ...tableState,
  view: (h, model) => {
    const s = diffTable(h.reads.theme);
    const { title, rows, added, columns } = h.props;
    const renderCells = (cells: DiffCells, state: 'header' | 'added' | 'removed' | 'normal') => {
      const header = state === 'header';
      const removed = state === 'removed';
      const addedRow = state === 'added';
      return cells.map((value, i) =>
        h.view
          .key(String(i))
          .style({ ...s.cell.view, width: widths[i] })
          .children(
            i === 1 && !header
              ? h.view
                  .style({
                    ...s.pill.view,
                    ...(addedRow && s.addedPill.view),
                    alignSelf: 'flex-start',
                    opacity: removed ? 0.55 : 1,
                  })
                  .children(
                    h.view.style({
                      ...s.dot.view,
                      ...(value === 'Classic' && s.dotClassic.view),
                      ...(value === 'Seasonal' && s.dotSeasonal.view),
                    }),
                    h.text.style(s.pillLabel.text).children(value),
                  )
              : h.text
                  .style({
                    ...s.cell.text,
                    ...(i === 0 && s.name.text),
                    ...(i === 2 && s.supplier.text),
                    ...(header && s.headCell.text),
                    ...(addedRow && s.added.text),
                    ...(removed && s.removed.text),
                    textDecorationLine: removed && i === 2 ? 'line-through' : 'none',
                  })
                  .children(value),
          ),
      );
    };

    const row = (cells: DiffCells, state: 'header' | 'added' | 'removed' | 'normal') => {
      const removed = state === 'removed';
      const addedRow = state === 'added';
      const selected = state !== 'header' && model.selectedRow === cells[0];
      const rowStyle = {
        ...s.heading.view,
        paddingHorizontal: 0,
        paddingVertical: 0,
        ...(removed && s.removedRow.view),
        ...(addedRow && s.addedRow.view),
        ...(selected && s.selectedRow.view),
      };
      if (state === 'header') {
        return h.view.key(`header-${cells[0]}`).style(rowStyle).children(renderCells(cells, state));
      }
      return Pressable(h, { onPress: DiffTableMessage.SelectRow({ key: cells[0] }) })
        .key(`${state}-${cells[0]}`)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', cells[0])
        .prop('accessibilityState', { selected })
        .style(rowStyle)
        .children(renderCells(cells, state));
    };

    return h.view
      .prop('className', h.props.className)
      .style({ ...s.root.view, ...s.card.view })
      .children(
        h.view.style(s.heading.view).children(
          h.text.style(s.title.text).children(title),
          Pressable(h, { onPress: DiffTableMessage.ToggleFilter() })
            .prop('accessibilityRole', 'togglebutton')
            .prop('accessibilityLabel', 'Changed only')
            .prop('accessibilityState', { checked: model.changedOnly })
            .style({ ...s.filter.view, ...(model.changedOnly && s.active.view) })
            .children(
              h.text
                .style({ ...s.filter.text, ...(model.changedOnly && s.active.text) })
                .children('Changed only'),
            ),
        ),
        row(columns, 'header'),
        rows
          .filter((r) => !model.changedOnly || Boolean(r.removed))
          .map((r) => row(r.cells, r.removed && isTinted(model.stage) ? 'removed' : 'normal')),
        showsAdded(model.stage) ? row(added, 'added') : null,
      );
  },
});

export function DiffTable<M>(h: ThemedH<M>, options: DiffTableOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: tableProps(options),
  });
}
