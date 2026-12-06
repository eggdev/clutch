import type {
  FilterTableChip,
  FilterTableOptions,
  FilterTableRow,
  FilterTableStatus,
} from '@repo/design-system/ui/filter-table-options';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

export const filterTableDefaults: ReadonlyArray<FilterTableRow> = [
  { task: 'Restock mango sorbet', date: 'Dec 03', status: 'todo', owner: 'Mango Moon Gelato' },
  { task: 'Churn black sesame', date: 'Sep 22', status: 'progress', owner: 'Kumo Creamery' },
  { task: 'Print summer menu', date: 'Jan 02', status: 'todo', owner: 'Coral Coast Sorbet' },
  { task: 'Taste-test batch 42', date: 'Nov 08', status: 'progress', owner: 'Maple Orbit' },
  { task: 'Order waffle cones', date: 'Apr 14', status: 'done', owner: 'Aurora Scoops' },
];

export const filterTableStatusLabels: Record<FilterTableStatus, string> = {
  todo: 'To do',
  progress: 'In Progress',
  done: 'Completed',
};

export const filterTableDefaultFilters: ReadonlyArray<FilterTableChip> = [
  { key: 'all', label: 'All' },
  { key: 'todo', label: 'To do' },
  { key: 'progress', label: 'In Progress' },
  { key: 'done', label: 'Completed' },
];

export const FilterTableMessage = UiSchema.TaggedEnum({
  ChoseFilter: { key: Schema.String },
  Searched: { query: Schema.String },
});

const filterTableRowSchema = Schema.Struct({
  task: Schema.String,
  date: Schema.String,
  status: Schema.Literals(['todo', 'progress', 'done']),
  owner: Schema.String,
});

const filterTableChipSchema = Schema.Struct({
  key: Schema.Literals(['all', 'todo', 'progress', 'done']),
  label: Schema.String,
  dot: Schema.optional(Schema.String),
  count: Schema.optional(Schema.Number),
});

export const filterTableSpec = {
  name: 'FilterTable',
  props: Schema.Struct({
    rows: Schema.Array(filterTableRowSchema),
    filters: Schema.Array(filterTableChipSchema),
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    filter: Schema.String,
    query: Schema.String,
  }),
  message: FilterTableMessage,
} as const;

type FilterTableModel = typeof filterTableSpec.model.Type;
type FilterTableMsg = typeof FilterTableMessage.Type;
type FilterTableProps = typeof filterTableSpec.props.Type;

export const filterTableState = {
  init: (): FilterTableModel => ({ filter: 'all', query: '' }),
  update: (
    $: Component.Update<FilterTableModel, FilterTableMsg, never, FilterTableProps>,
    msg: FilterTableMsg,
  ) => {
    if (msg._tag === 'ChoseFilter') {
      return $.evolve({ filter: msg.key });
    }
    return $.evolve({ query: msg.query });
  },
};

export function filterTableBindings(options: FilterTableOptions) {
  return {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      rows: options.rows ?? filterTableDefaults,
      filters: options.filters ?? filterTableDefaultFilters,
      className: options.className,
    },
  };
}

export function filterTableVisibleRows(
  rows: ReadonlyArray<FilterTableRow>,
  filter: string,
  query: string,
) {
  const needle = query.trim().toLocaleLowerCase();
  return rows.filter(
    (row) =>
      (filter === 'all' || row.status === filter) &&
      (!needle ||
        `${row.task} ${row.date} ${filterTableStatusLabels[row.status]} ${row.owner}`
          .toLocaleLowerCase()
          .includes(needle)),
  );
}

export function filterTableChipCount(chip: FilterTableChip, rows: ReadonlyArray<FilterTableRow>) {
  if (chip.count !== undefined) {
    return chip.count;
  }
  if (chip.key === 'all') {
    return rows.length;
  }
  return rows.filter((row) => row.status === chip.key).length;
}
