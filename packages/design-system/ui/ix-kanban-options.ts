export type IxKanbanColumn<T> = {
  readonly id: string;
  readonly title: string;
  readonly items: ReadonlyArray<T>;
  readonly disabled?: boolean | undefined;
};

export type IxKanbanMoveInfo = {
  readonly itemId: string;
  readonly fromColumnId: string;
  readonly toColumnId: string;
  readonly fromIndex: number;
  readonly toIndex: number;
};

export type IxKanbanOptions<M, T, Content = unknown> = {
  readonly key: string;
  readonly columns: ReadonlyArray<IxKanbanColumn<T>>;
  readonly getItemId: (item: T) => string;
  readonly getItemLabel: (item: T) => string;
  readonly renderItem: (item: T) => Content;
  readonly onColumnsChange: (
    next: ReadonlyArray<IxKanbanColumn<T>>,
    info?: IxKanbanMoveInfo | undefined,
  ) => M | undefined;
  readonly label?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly className?: string | undefined;
};
