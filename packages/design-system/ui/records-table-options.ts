export type RecordStrength = 'strong' | 'weak' | 'veryweak' | 'none';

export type RecordRow = {
  readonly id: string;
  readonly name: string;
  readonly tags: ReadonlyArray<string>;
  readonly last: string;
  readonly strength: RecordStrength;
  readonly website?: string;
};

export type RecordsTableOptions<M = never> = {
  readonly records?: ReadonlyArray<RecordRow>;
  readonly className?: string;
  readonly search?: string;
  readonly filter?: string;
  readonly selected?: ReadonlyArray<string>;
  readonly onSearch?: (value: string) => M;
  readonly onFilter?: (value: string) => M;
  readonly onSelect?: (id: string, selected: boolean) => M;
  readonly onSort?: (key: 'name' | 'last' | 'strength') => M;
  readonly onAction?: (action: string) => M;
};
