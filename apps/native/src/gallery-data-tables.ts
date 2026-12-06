import { Badge } from '@repo/design-system/ui/native/badge';
import { DataTable } from '@repo/design-system/ui/native/data-table';
import { FilterTable } from '@repo/design-system/ui/native/filter-table';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

type Row = {
  readonly name: string;
  readonly city: string;
  readonly units: number;
  readonly status: string;
};

const rows: ReadonlyArray<Row> = [
  { name: 'Riverside Lofts', city: 'Austin', units: 120, status: 'Active' },
  { name: 'Elm Street Flats', city: 'Denver', units: 9, status: 'Paused' },
  { name: 'Harbor Lane', city: 'Seattle', units: 100, status: 'Active' },
  { name: 'Oak Court', city: 'Austin', units: 20, status: 'Done' },
  { name: 'Maple Terrace', city: 'Boulder', units: 64, status: 'Active' },
  { name: 'Cedar House', city: 'Denver', units: 42, status: 'Paused' },
];

export function galleryDataTables<M>(h: ThemedH<M>) {
  return {
    'data-table': () =>
      DataTable(h, {
        key: 'properties',
        data: rows,
        pageSize: 3,
        searchable: true,
        selectable: true,
        columns: [
          { key: 'name', header: 'Name', sortable: true },
          { key: 'city', header: 'City', sortable: true },
          { key: 'units', header: 'Units', sortable: true },
          {
            key: 'status',
            header: 'Status',
            render: (value) =>
              Badge(h, { variant: value === 'Active' ? 'success-light' : 'default' }).children(
                String(value),
              ),
          },
        ],
      }),
    'filter-table': () => FilterTable(h),
  };
}
