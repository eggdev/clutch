export type DiffCells = readonly [string, string, string];

export type DiffRow = {
  readonly cells: DiffCells;
  readonly removed?: boolean | undefined;
};

export type DiffTableOptions = {
  readonly key?: string | undefined;
  readonly title?: string | undefined;
  readonly columns?: DiffCells | undefined;
  readonly rows?: ReadonlyArray<DiffRow> | undefined;
  readonly added?: DiffCells | undefined;
  readonly className?: string | undefined;
};
