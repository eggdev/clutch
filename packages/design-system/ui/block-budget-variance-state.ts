import {
  PERIOD_NAME,
  TEAMS,
  figuresOf,
  isPeriod,
  lineFigures,
  teamFigures,
} from '@repo/design-system/ui/block-budget-variance-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockBudgetVarianceMessage = UiSchema.TaggedEnum({
  PickedPeriod: { period: Schema.String },
  Toggled: { id: Schema.String },
});

export const blockBudgetVarianceSpec = {
  name: 'DesignSystemBlockBudgetVariance',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({ period: Schema.String, open: Schema.String }),
  message: BlockBudgetVarianceMessage,
} as const;

const definition = Component.define(blockBudgetVarianceSpec);
const Message = BlockBudgetVarianceMessage;

const state = {
  init: definition.init(() => ({ period: 'month', open: 'product' })),
  update: definition.update({
    PickedPeriod: ($, { period }) => (isPeriod(period) ? $.evolve({ period }) : $.model),
    Toggled: ($, { id }) => $.evolve({ open: $.model.open === id ? '' : id }),
  }),
};

type Model = typeof blockBudgetVarianceSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockBudgetVarianceSpec.props.Type
>;

const blockBudgetVarianceStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** The period, the total across teams, and each team with its figures, its lines and whether it is open. */
export function blockBudgetVarianceView(model: Model) {
  const period = isPeriod(model.period) ? model.period : 'month';
  const teams = TEAMS.map((team) => ({
    team,
    figures: teamFigures(team, period),
    open: model.open === team.id,
    lines: team.lines.map((line) => ({ line, figures: lineFigures(line, period) })),
  }));
  const total = figuresOf(
    teams.reduce((a, t) => a + t.figures.actual, 0),
    teams.reduce((a, t) => a + t.figures.budget, 0),
  );
  return { period, name: PERIOD_NAME[period], total, teams };
}

type BlockBudgetVarianceStateUpdate = Component.Update<
  typeof blockBudgetVarianceSpec.model.Type,
  typeof blockBudgetVarianceSpec.message.Type,
  never,
  typeof blockBudgetVarianceSpec.props.Type
>;

export const blockBudgetVarianceState = {
  ...blockBudgetVarianceStateRaw,
  update: (
    $: BlockBudgetVarianceStateUpdate,
    message: typeof blockBudgetVarianceSpec.message.Type,
  ) => blockBudgetVarianceStateRaw.update($, message),
};
