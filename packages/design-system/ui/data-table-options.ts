import type { View } from 'effect/ui';

export type DataTableCell = string | number | boolean | null | undefined;

export type DataTableColumn<T, Content = View.Input<never>> = {
  readonly key: keyof T & string;
  readonly header: string;
  readonly sortable?: boolean | undefined;
  readonly render?: ((value: T[keyof T], row: T) => Content) | undefined;
  readonly className?: string | undefined;
  /** `end` right-aligns the header and the cells, as for numbers. */
  readonly align?: 'start' | 'end' | undefined;
  /** Sets the cells in the medium weight, as for a row's name. */
  readonly emphasis?: boolean | undefined;
};

export type DataTableOptions<
  M,
  T extends Record<string, DataTableCell>,
  Content = View.Input<M>,
> = {
  readonly key?: string | undefined;
  readonly data: ReadonlyArray<T>;
  readonly columns: ReadonlyArray<DataTableColumn<T, Content>>;
  readonly pageSize?: number | undefined;
  readonly searchable?: boolean | undefined;
  readonly selectable?: boolean | undefined;
  readonly className?: string | undefined;
};
