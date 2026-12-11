import { galleryInvoices, invoiceColumns } from '@repo/application/ui/gallery-table';
import {
  table,
  tableHeader,
  tableBody,
  tableFooter,
  tableRow,
  tableCell,
  tableHead,
  tableCaption,
} from '@repo/design-system/ui/web/table';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const styles = stylex.create({ invoice: { fontWeight: 500 } });
export function galleryTable<M>(h: Html.H<M>) {
  return {
    table: () =>
      table(h).children(
        tableCaption(h).children('A list of recent invoices.'),
        tableHeader(h).children(
          tableRow(h).children(
            invoiceColumns.map((label) => tableHead(h).key(label).children(label)),
          ),
        ),
        tableBody(h).children(
          galleryInvoices.map((values) =>
            tableRow(h)
              .key(values[0])
              .children(
                values.map((value, i) =>
                  tableCell(h, {
                    className: i === 0 ? stylex.props(styles.invoice).className : undefined,
                  })
                    .key(String(i))
                    .children(value),
                ),
              ),
          ),
        ),
        tableFooter(h).children(
          tableRow(h).children(
            tableCell(h, { colSpan: 3 }).children('Total'),
            tableCell(h).children('$750.00'),
          ),
        ),
      ),
  };
}
