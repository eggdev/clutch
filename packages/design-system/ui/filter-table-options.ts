export type FilterTableStatus = 'todo' | 'progress' | 'done';

export type FilterTableRow = {
  readonly task: string;
  readonly date: string;
  readonly status: FilterTableStatus;
  readonly owner: string;
};

export type FilterTableChip = {
  readonly key: 'all' | FilterTableStatus;
  readonly label: string;
  readonly dot?: string | undefined;
  readonly count?: number | undefined;
};

export type FilterTableOptions = {
  readonly key?: string | undefined;
  readonly rows?: ReadonlyArray<FilterTableRow> | undefined;
  readonly filters?: ReadonlyArray<FilterTableChip> | undefined;
  readonly className?: string | undefined;
};
