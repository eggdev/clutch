import {
  PLAN_COPY,
  SEAT_STOPS,
  fits,
  recommendedPlan,
  seatCents,
} from '@repo/design-system/ui/block-pricing-calculator-data';
import { PLANS } from '@repo/design-system/ui/block-usage-pricing-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockPricingCalculatorMessage = UiSchema.TaggedEnum({
  ChangedSeats: { index: Schema.Number },
  ChangedPeriod: { yearly: Schema.Boolean },
  ChosePlan: { plan: Schema.String },
  UsedSeats: { seats: Schema.Number },
});

export const blockPricingCalculatorSpec = {
  name: 'DesignSystemBlockPricingCalculator',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    index: Schema.Number,
    yearly: Schema.Boolean,
    picked: Schema.NullOr(Schema.String),
  }),
  message: BlockPricingCalculatorMessage,
} as const;

const definition = Component.define(blockPricingCalculatorSpec);

const state = {
  init: definition.init(() => ({
    index: 5,
    yearly: true,
    picked: null,
  })),
  update: definition.update({
    ChangedSeats: ($, { index }) =>
      $.evolve({ index: Math.min(SEAT_STOPS.length - 1, Math.max(0, Math.round(index))) }),
    ChangedPeriod: ($, { yearly }) => $.evolve({ yearly }),
    ChosePlan: ($, { plan }) => $.evolve({ picked: plan }),
    UsedSeats: ($, { seats }) => {
      let index = 0;
      for (const [i, s] of SEAT_STOPS.entries()) {
        if (s <= seats) {
          index = i;
        }
      }
      return $.evolve({ index });
    },
  }),
};

type Model = typeof blockPricingCalculatorSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof BlockPricingCalculatorMessage.Type,
  never,
  typeof blockPricingCalculatorSpec.props.Type
>;

const blockPricingCalculatorStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof BlockPricingCalculatorMessage.Type) =>
    state.update($, message),
};

/** Derived view model for `BlockPricingCalculator`, shared by web and native. */
export function blockPricingCalculatorView(model: Model) {
  const seats = SEAT_STOPS[model.index] ?? SEAT_STOPS[0];
  const rec = recommendedPlan(seats);
  const pickedPlan = PLANS.find((p) => p.id === model.picked);
  const chosen = pickedPlan !== undefined && fits(pickedPlan, seats) ? pickedPlan : rec;
  const chosenCents = seatCents(chosen, model.yearly) * seats;

  const cards = PLANS.map((plan) => {
    const copy = PLAN_COPY[plan.id];
    const fit = fits(plan, seats);
    const isChosen = chosen.id === plan.id;
    const isRecommended = plan.id === rec.id;
    const perSeat = seatCents(plan, model.yearly);
    const total = perSeat * seats;
    const features = [
      ...copy.features,
      ...copy.more.filter((m) => seats >= m.from).map((m) => m.text),
    ];
    return {
      plan,
      copy,
      fit,
      isChosen,
      isRecommended,
      perSeat,
      total,
      features,
    };
  });

  return {
    seats,
    rec,
    chosen,
    chosenCents,
    cards,
  };
}

type BlockPricingCalculatorStateUpdate = Component.Update<
  typeof blockPricingCalculatorSpec.model.Type,
  typeof blockPricingCalculatorSpec.message.Type,
  never,
  typeof blockPricingCalculatorSpec.props.Type
>;

export const blockPricingCalculatorState = {
  ...blockPricingCalculatorStateRaw,
  update: (
    $: BlockPricingCalculatorStateUpdate,
    message: typeof blockPricingCalculatorSpec.message.Type,
  ) => blockPricingCalculatorStateRaw.update($, message),
};
