import type { DiffTableOptions } from '@repo/design-system/ui/diff-table-options';
import {
  DiffTableMessage,
  isTinted,
  showsAdded,
  tableProps,
  tableSpec,
  tableState,
} from '@repo/design-system/ui/diff-table-state';
import { diffTable } from '@repo/design-system/ui/styles/diff-table';
import { diffTableWeb } from '@repo/design-system/ui/web/internal/diff-table.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const cls = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

/** Enter and Space select a row, as a click does. */
const activate =
  <Message>(message: Message) =>
  ({ key }: { readonly key: string }) =>
    key === 'Enter' || key === ' ' ? message : undefined;

const Control = Html.component(tableSpec).make({
  ...tableState,
  view: (h, model) => {
    const { title, columns, rows, added } = h.props;
    const tinted = isTinted(model.stage);
    const addedVisible = showsAdded(model.stage);
    const addedSelected = model.selectedRow === added[0];
    const pill = (label: string, isAdded = false) =>
      h.span
        .class(cls(diffTable.pill, isAdded && diffTable.addedPill))
        .children(
          h.span.class(
            cls(
              diffTable.dot,
              label === 'Classic' && diffTable.dotClassic,
              label === 'Seasonal' && diffTable.dotSeasonal,
            ),
          ),
          h.span.class(cls(diffTable.pillLabel)).children(label),
        );

    return h.div.class(cls(diffTable.root), h.props.className).children(
      h.div.class(cls(diffTable.card)).children(
        h.div.class(cls(diffTable.heading)).children(
          h.span.class(cls(diffTable.title)).children(title),
          h.button
            .attrs({ type: 'button', 'aria-pressed': model.changedOnly ? 'true' : 'false' })
            .class(
              cls(diffTable.filter, diffTableWeb.button, model.changedOnly && diffTable.active),
            )
            .on('click', DiffTableMessage.ToggleFilter())
            .children('Changed only'),
        ),
        h.table.class(cls(diffTableWeb.table)).children(
          h.colgroup.children(
            h.col.class(cls(diffTableWeb.nameColumn)),
            h.col.class(cls(diffTableWeb.categoryColumn)),
            h.col.class(cls(diffTableWeb.supplierColumn)),
          ),
          h.thead.children(
            h.tr
              .class(cls(diffTableWeb.headRow))
              .children(
                columns.map((column, index) =>
                  h.th.key(String(index)).class(cls(diffTable.headCell)).children(column),
                ),
              ),
          ),
          h.tbody.children(
            rows
              .filter((row) => !model.changedOnly || Boolean(row.removed))
              .map((row) => {
                const out = Boolean(row.removed) && tinted;
                const selected = model.selectedRow === row.cells[0];
                return h.tr
                  .key(row.cells[0])
                  .attrs({
                    'aria-selected': selected ? 'true' : 'false',
                    'data-selected': String(selected),
                    tabindex: '0',
                  })
                  .class(
                    cls(
                      diffTableWeb.row,
                      diffTableWeb.selectable,
                      out && diffTableWeb.tinted,
                      selected && diffTable.selectedRow,
                    ),
                  )
                  .on('click', DiffTableMessage.SelectRow({ key: row.cells[0] }))
                  .on('keydown', activate(DiffTableMessage.SelectRow({ key: row.cells[0] })), {
                    preventDefault: true,
                  })
                  .children(
                    h.td
                      .class(cls(diffTable.cell, diffTable.name, out && diffTable.removed))
                      .children(row.cells[0]),
                    h.td
                      .class(cls(diffTable.cell, out && diffTableWeb.faded))
                      .children(pill(row.cells[1])),
                    h.td
                      .class(
                        cls(
                          diffTable.cell,
                          diffTable.supplier,
                          diffTableWeb.nowrap,
                          out && diffTable.removed,
                          out && diffTableWeb.struck,
                        ),
                      )
                      .children(row.cells[2]),
                  );
              }),
            h.tr
              .key('added')
              .attrs({
                'aria-selected': addedSelected ? 'true' : 'false',
                'data-selected': String(addedSelected),
                tabindex: addedVisible ? '0' : '-1',
              })
              .on('click', DiffTableMessage.SelectRow({ key: added[0] }))
              .on('keydown', activate(DiffTableMessage.SelectRow({ key: added[0] })), {
                preventDefault: true,
              })
              .children(
                h.td
                  .attr('colspan', '3')
                  .class(cls(diffTableWeb.flush))
                  .children(
                    h.div
                      .attr('aria-hidden', addedVisible ? 'false' : 'true')
                      .class(cls(diffTableWeb.reveal, addedVisible && diffTableWeb.revealed))
                      .children(
                        h.div
                          .class(
                            cls(
                              diffTableWeb.clip,
                              diffTableWeb.selectable,
                              diffTable.addedRow,
                              addedSelected && diffTable.selectedRow,
                            ),
                          )
                          .children(
                            h.div
                              .class(cls(diffTableWeb.addedGrid))
                              .children(
                                h.span
                                  .class(cls(diffTable.cell, diffTable.name, diffTable.added))
                                  .children(added[0]),
                                h.span.class(cls(diffTable.cell)).children(pill(added[1], true)),
                                h.span
                                  .class(cls(diffTable.cell, diffTable.added))
                                  .children(added[2]),
                              ),
                          ),
                      ),
                  ),
              ),
          ),
        ),
      ),
    );
  },
});

/** AI-proposed edits sweeping through a table: rows tint as removals, then the added row expands in and the diff rests. */
export function DiffTable<M>(h: Html.H<M>, options: DiffTableOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: tableProps(options),
  });
}
