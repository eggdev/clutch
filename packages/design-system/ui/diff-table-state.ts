import type {
  DiffCells,
  DiffRow,
  DiffTableOptions,
} from '@repo/design-system/ui/diff-table-options';
import { Effect, Schema, Stream } from 'effect';
import type { Component } from 'effect/ui';
import { Subscription, UiSchema } from 'effect/ui';

export const defaultRows: ReadonlyArray<DiffRow> = [
  { cells: ['Rocky Road', 'Classic', 'aurora-scoops'], removed: true },
  { cells: ['Bubblegum', 'Retro', 'kumo-creamery'], removed: true },
  { cells: ['Mint Chip', 'Classic', 'maple-orbit'], removed: false },
];
export const defaultAdded: DiffCells = ['Pistachio', 'Seasonal', 'maple-orbit'];
export const defaultColumns: DiffCells = ['Flavor', 'Category', 'Supplier'];
export const defaultTitle = 'Proposed menu cleanup';

/** The proposed edit plays once: the first step waits 800ms, then each later step waits 1000ms. */
export const stageSteps: ReadonlyArray<number> = [800, 1000, 1000];

export const DiffTableMessage = UiSchema.TaggedEnum({
  Advanced: { from: Schema.Number },
  ToggleFilter: {},
  SelectRow: { key: Schema.String },
});

export const DiffTableModel = Schema.Struct({
  stage: Schema.Number,
  changedOnly: Schema.Boolean,
  selectedRow: Schema.NullOr(Schema.String),
});

/** Removed rows tint from stage 2, and the added row expands in at stage 3. */
export const isTinted = (stage: number) => stage >= 2;
export const showsAdded = (stage: number) => stage >= 3;

/** One timer per stage: it restarts when the stage changes and stops once the diff rests. */
export const diffTableSubscriptions = (model: { readonly stage: number }) => [
  model.stage < stageSteps.length &&
    Subscription.make('diff-table-stage', [model.stage], ([from]) =>
      Stream.fromEffect(Effect.sleep(stageSteps[from] ?? 0)).pipe(
        Stream.as(DiffTableMessage.Advanced({ from })),
      ),
    ),
];

const Cells = Schema.Tuple([Schema.String, Schema.String, Schema.String]);

export const tableSpec = {
  name: 'DiffTable',
  props: Schema.Struct({
    title: Schema.String,
    columns: Cells,
    rows: Schema.Array(Schema.Struct({ cells: Cells, removed: Schema.optional(Schema.Boolean) })),
    added: Cells,
    className: Schema.optional(Schema.String),
  }),
  model: DiffTableModel,
  message: DiffTableMessage,
};

type Update = Component.Update<
  typeof DiffTableModel.Type,
  typeof DiffTableMessage.Type,
  never,
  typeof tableSpec.props.Type
>;

export const tableState = {
  init: (): typeof DiffTableModel.Type => ({ stage: 0, changedOnly: false, selectedRow: null }),
  update: {
    ToggleFilter: ($: Update) => $.evolve({ changedOnly: !$.model.changedOnly }),
    SelectRow: ($: Update, { key }: { readonly key: string }) =>
      $.evolve({ selectedRow: $.model.selectedRow === key ? null : key }),
    Advanced: ($: Update, { from }: { readonly from: number }) =>
      from === $.model.stage ? $.evolve({ stage: from + 1 }) : $.model,
  },
  subscriptions: ({ model }: { readonly model: typeof DiffTableModel.Type }) =>
    diffTableSubscriptions(model),
};

export const tableProps = (options: DiffTableOptions) => ({
  title: options.title ?? defaultTitle,
  columns: options.columns ?? defaultColumns,
  rows: options.rows ?? defaultRows,
  added: options.added ?? defaultAdded,
  ...(options.className === undefined ? {} : { className: options.className }),
});
