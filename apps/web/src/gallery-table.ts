import { galleryInvoices, invoiceColumns } from '@repo/application/ui/gallery-table';
import {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableRow,
  TableCell,
  TableHead,
  TableCaption,
} from '@repo/design-system/ui/web/table';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const styles = stylex.create({ invoice: { fontWeight: 500 } });
export function galleryTable<M>(h: Html.H<M>) {
  return {
    table: () =>
      Table(h).children(
        TableCaption(h).children('A list of recent invoices.'),
        TableHeader(h).children(
          TableRow(h).children(
            invoiceColumns.map((label) => TableHead(h).key(label).children(label)),
          ),
        ),
        TableBody(h).children(
          galleryInvoices.map((values) =>
            TableRow(h)
              .key(values[0])
              .children(
                values.map((value, i) =>
                  TableCell(h, {
                    className: i === 0 ? stylex.props(styles.invoice).className : undefined,
                  })
                    .key(String(i))
                    .children(value),
                ),
              ),
          ),
        ),
        TableFooter(h).children(
          TableRow(h).children(
            TableCell(h, { colSpan: 3 }).children('Total'),
            TableCell(h).children('$750.00'),
          ),
        ),
      ),
  };
}
