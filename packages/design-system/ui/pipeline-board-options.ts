export type PipelineView = 'kanban' | 'list';

export type PipelineStage = {
  readonly id: string;
  readonly label: string;
};

export type PipelineCard = {
  readonly id: string;
  /** The stage the card starts in. */
  readonly stage: string;
  readonly name: string;
  /** A line under the name (a phone number, a company). */
  readonly detail?: string | undefined;
  /** A short age or date, shown at the right. */
  readonly age?: string | undefined;
  /** A note, shown under the card's details. */
  readonly note?: string | undefined;
};

export type PipelineMove = {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  /** The card's position in the stage it landed in. */
  readonly index: number;
};

export type PipelineBoardOptions<M> = {
  /** Tells two boards in one view apart; unique across the page. */
  readonly key?: string | undefined;
  readonly title: string;
  readonly description?: string | undefined;
  readonly stages: ReadonlyArray<PipelineStage>;
  readonly cards: ReadonlyArray<PipelineCard>;
  readonly defaultView?: PipelineView | undefined;
  /** The view switch's accessible name. */
  readonly label?: string | undefined;
  /** A card was moved to a new place. */
  readonly onMove?: ((move: PipelineMove) => M | undefined) | undefined;
  readonly onViewChange?: ((view: PipelineView) => M | undefined) | undefined;
  readonly className?: string | undefined;
};

/** Demo stages and cards: invented leads with reserved example phone numbers. */
export const samplePipelineStages: ReadonlyArray<PipelineStage> = [
  { id: 'new', label: 'To call' },
  { id: 'called', label: 'Called' },
  { id: 'qualified', label: 'Qualified' },
];

export const samplePipelineCards: ReadonlyArray<PipelineCard> = [
  {
    id: 'c1',
    stage: 'new',
    name: 'Maren Voss',
    detail: '+1 555 0101',
    age: '2d',
    note: 'Asked about evening sessions',
  },
  { id: 'c2', stage: 'new', name: 'Tobias Kern', detail: '+1 555 0102', age: '4d' },
  {
    id: 'c3',
    stage: 'new',
    name: 'Priya Anand',
    detail: '+1 555 0103',
    age: '9d',
    note: 'Walk-in, left a number',
  },
  {
    id: 'c4',
    stage: 'called',
    name: 'Jonas Falk',
    detail: '+1 555 0104',
    age: '1d',
    note: 'Wants a team plan',
  },
  { id: 'c5', stage: 'called', name: 'Amelie Roth', detail: '+1 555 0105', age: '3d' },
  {
    id: 'c6',
    stage: 'qualified',
    name: 'Diego Marin',
    detail: '+1 555 0106',
    age: '1d',
    note: 'Trial booked for Friday',
  },
  { id: 'c7', stage: 'qualified', name: 'Sofia Lind', detail: '+1 555 0107', age: '6d' },
];
