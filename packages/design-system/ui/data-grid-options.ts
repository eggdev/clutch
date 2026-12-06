export type DataGridValue = string | number;

export type DataGridColumn = {
  readonly id: string;
  readonly label: string;
  /** Column width in px. */
  readonly width?: number | undefined;
  readonly sortable?: boolean | undefined;
  /** How a cell reads: `stack` is a bold line over a muted one from another field. */
  readonly kind?: 'text' | 'stack' | 'number' | 'currency' | undefined;
  /** For `stack`: the field shown in the muted second line. */
  readonly secondary?: string | undefined;
};

export type DataGridRow = { readonly id: string | number } & Readonly<
  Record<string, DataGridValue>
>;

export type DataGridSort = {
  readonly column: string;
  readonly direction: 'asc' | 'desc' | '';
};

export type DataGridPage = { readonly page: number; readonly size: number };

export type DataGridOptions<M> = {
  /** Tells two grids in one view apart; unique across the page. */
  readonly key?: string | undefined;
  readonly columns: ReadonlyArray<DataGridColumn>;
  readonly rows: ReadonlyArray<DataGridRow>;
  /** Choices in the rows-per-page select. Default 5, 10, 25, 50, 100. */
  readonly pageSizes?: ReadonlyArray<number> | undefined;
  readonly defaultPageSize?: number | undefined;
  readonly defaultSort?:
    | { readonly column: string; readonly direction: 'asc' | 'desc' }
    | undefined;
  /** The table's accessible name. */
  readonly label?: string | undefined;
  readonly onSortChange?: ((sort: DataGridSort) => M | undefined) | undefined;
  readonly onPageChange?: ((change: DataGridPage) => M | undefined) | undefined;
  readonly className?: string | undefined;
};
