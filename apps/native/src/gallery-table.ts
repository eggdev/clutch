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
} from '@repo/design-system/ui/native/table';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryTable<M>(h: ThemedH<M>) {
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
                  TableCell(h)
                    .style(i === 0 ? { fontWeight: '500' } : {})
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
