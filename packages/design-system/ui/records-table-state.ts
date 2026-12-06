import type { RecordRow, RecordStrength } from '@repo/design-system/ui/records-table-options';

export type RecordsTableState = {
  readonly query: string;
  readonly filter: string;
  readonly selected: ReadonlyArray<string>;
  readonly sortKey: 'name' | 'last' | 'strength';
  readonly sortDir: 1 | -1;
  readonly visibleColumns: ReadonlyArray<'name' | 'tags' | 'last' | 'strength' | 'website'>;
};

export const initialRecordsTableState: RecordsTableState = {
  query: '',
  filter: 'All',
  selected: [],
  sortKey: 'name',
  sortDir: 1,
  visibleColumns: ['name', 'tags', 'last', 'strength', 'website'],
};

export const recordsColumns = [
  'Company',
  'Categories',
  'Last interaction',
  'Connection strength',
  'Links',
];

export const recordStrengths = ['All', 'strong', 'weak', 'veryweak', 'none'];

export const defaultRecords: ReadonlyArray<RecordRow> = [
  {
    id: 'aurora',
    name: 'Aurora Scoops, Reykjavik',
    tags: ['Gelato', 'Seasonal'],
    last: '9 days ago',
    strength: 'strong',
    website: 'aurora-scoops.example.com',
  },
  {
    id: 'kumo',
    name: 'Kumo Creamery, Tokyo',
    tags: ['B2C', 'Cafe', 'Vegan'],
    last: '3 weeks ago',
    strength: 'strong',
  },
  {
    id: 'sol',
    name: 'Sol y Nieve, Buenos Aires',
    tags: ['Gelato', 'Local'],
    last: '2 months ago',
    strength: 'weak',
  },
  {
    id: 'maple',
    name: 'Maple Orbit, Montreal',
    tags: ['B2B', 'Wholesale'],
    last: '15 days ago',
    strength: 'weak',
  },
];

const labels: Record<RecordStrength, string> = {
  strong: 'Very strong',
  weak: 'Weak',
  veryweak: 'Very weak',
  none: 'No communication',
};

export const strengthLabel = (strength: RecordStrength) => labels[strength];

const rank: Record<RecordStrength, number> = { none: 0, veryweak: 1, weak: 2, strong: 3 };

const sortValue = (row: RecordRow, key: RecordsTableState['sortKey']) =>
  key === 'strength' ? rank[row.strength] : row[key];

const matches = (row: RecordRow, state: RecordsTableState) =>
  `${row.name} ${row.tags.join(' ')} ${row.last} ${row.strength}`
    .toLowerCase()
    .includes(state.query.toLowerCase()) &&
  (state.filter === 'All' || row.strength === state.filter);

export function filterRecords(rows: ReadonlyArray<RecordRow>, state: RecordsTableState) {
  return rows
    .filter((row) => matches(row, state))
    .toSorted(
      (a, b) =>
        String(sortValue(a, state.sortKey)).localeCompare(
          String(sortValue(b, state.sortKey)),
          undefined,
          {
            numeric: true,
          },
        ) * state.sortDir,
    );
}
