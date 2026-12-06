import {
  METRICS,
  REGIONS,
  STEPS,
  clamp,
  ranked,
} from '@repo/design-system/ui/block-choropleth-explorer-data';
import type { MetricId } from '@repo/design-system/ui/block-choropleth-explorer-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockChoroplethExplorerMessage = UiSchema.TaggedEnum({
  PickedMetric: { value: Schema.String },
  Hovered: { index: Schema.Number },
  Opened: { index: Schema.Number },
  Back: {},
  ToggledStep: { step: Schema.Number },
  ListKey: { key: Schema.String },
  ListFocused: {},
});

const Message = BlockChoroplethExplorerMessage;

export const blockChoroplethExplorerSpec = {
  name: 'DesignSystemBlockChoroplethExplorer',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    metric: Schema.String,
    hovered: Schema.Number,
    active: Schema.Number,
    selected: Schema.Number,
    step: Schema.Number,
    returned: Schema.Number,
  }),
  message: Message,
} as const;

const definition = Component.define(blockChoroplethExplorerSpec);

const state = {
  init: definition.init(() => ({
    metric: 'bookings',
    hovered: -1,
    active: -1,
    selected: -1,
    step: -1,
    returned: 0,
  })),
  update: definition.update({
    PickedMetric: ($, { value }) =>
      $.evolve({
        metric:
          value === 'bookings' || value === 'noshows' || value === 'wait' ? value : 'bookings',
      }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
    Opened: ($, { index }) => $.evolve({ selected: index, active: index, hovered: -1 }),
    Back: ($) => $.evolve({ selected: -1, returned: $.model.returned + 1 }),
    ToggledStep: ($, { step }) => $.evolve({ step: $.model.step === step ? -1 : step }),
    ListFocused: ($) =>
      $.model.active >= 0 ? $.model : $.evolve({ active: ranked($.model.metric)[0] ?? 0 }),
    ListKey: ($, { key }) => {
      const order = ranked($.model.metric);
      const at = order.indexOf($.model.active);
      if (key === 'Enter' || key === ' ') {
        return $.model.active < 0 ? $.model : $.evolve({ selected: $.model.active });
      }
      let next = at;
      if (key === 'ArrowDown' || key === 'ArrowRight') {
        next = at + 1;
      } else if (key === 'ArrowUp' || key === 'ArrowLeft') {
        next = at - 1;
      } else if (key === 'Home') {
        next = 0;
      } else if (key === 'End') {
        next = order.length - 1;
      }
      return $.evolve({
        active: order[clamp(next, 0, order.length - 1)] ?? 0,
        hovered: -1,
      });
    },
  }),
};

type Update = Component.Update<
  typeof blockChoroplethExplorerSpec.model.Type,
  typeof Message.Type,
  never,
  typeof blockChoroplethExplorerSpec.props.Type
>;
const blockChoroplethExplorerStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

export type BlockChoroplethExplorerModel = typeof blockChoroplethExplorerSpec.model.Type;

export function blockChoroplethExplorerView(model: BlockChoroplethExplorerModel) {
  const id: MetricId =
    model.metric === 'noshows' || model.metric === 'wait' || model.metric === 'bookings'
      ? model.metric
      : 'bookings';
  const metric = METRICS[id];
  const values = REGIONS.map((r) => metric.pick(r));
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const stepOf = (v: number) =>
    clamp(Math.floor(((v - lo) / (hi - lo || 1)) * STEPS), 0, STEPS - 1);
  const order = ranked(metric.id);
  const highest = REGIONS[order[0] ?? 0] ?? {
    name: '',
    bookings: 0,
    noShows: 0,
    wait: 0,
    col: 0,
    row: 0,
    clinics: [],
  };
  const lowest = REGIONS[order.at(-1) ?? 0] ?? highest;
  const selected = model.selected >= 0 ? (REGIONS[model.selected] ?? null) : null;
  let focus = model.active;
  if (model.hovered >= 0) {
    focus = model.hovered;
  } else if (model.selected >= 0) {
    focus = model.selected;
  }
  const dimmed = (i: number) =>
    (model.step >= 0 ? stepOf(values[i] ?? 0) !== model.step : false) ||
    (selected !== null && i !== model.selected);
  const rankOf = (i: number) => order.indexOf(i) + 1;

  return {
    metric,
    values,
    lo,
    hi,
    stepOf,
    order,
    highest,
    lowest,
    selected,
    focus,
    dimmed,
    rankOf,
  };
}

type BlockChoroplethExplorerStateUpdate = Component.Update<
  typeof blockChoroplethExplorerSpec.model.Type,
  typeof blockChoroplethExplorerSpec.message.Type,
  never,
  typeof blockChoroplethExplorerSpec.props.Type
>;

export const blockChoroplethExplorerState = {
  ...blockChoroplethExplorerStateRaw,
  update: (
    $: BlockChoroplethExplorerStateUpdate,
    message: typeof blockChoroplethExplorerSpec.message.Type,
  ) => blockChoroplethExplorerStateRaw.update($, message),
};
