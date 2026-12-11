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
} from '@repo/design-system/ui/native/table';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryTable<M>(h: ThemedH<M>) {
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
                  tableCell(h)
                    .style(i === 0 ? { fontWeight: '500' } : {})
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
