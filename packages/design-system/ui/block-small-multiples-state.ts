import {
  TOTALS,
  WEEKS,
  clamp,
  sortedClinics,
} from '@repo/design-system/ui/block-small-multiples-data';
import type { SortId } from '@repo/design-system/ui/block-small-multiples-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockSmallMultiplesMessage = UiSchema.TaggedEnum({
  PickedSort: { sort: Schema.String },
  PickedScale: { scale: Schema.String },
  DimmedFlat: { on: Schema.Boolean },
  Hovered: { week: Schema.Number },
  Nudged: { delta: Schema.Number },
});

export const blockSmallMultiplesSpec = {
  name: 'DesignSystemBlockSmallMultiples',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    sort: Schema.String,
    scale: Schema.String,
    dim: Schema.Boolean,
    hover: Schema.Number,
  }),
  message: BlockSmallMultiplesMessage,
} as const;

const definition = Component.define(blockSmallMultiplesSpec);
const Message = BlockSmallMultiplesMessage;

const state = {
  init: definition.init(() => ({
    sort: 'latest',
    scale: 'own',
    dim: true,
    hover: -1,
  })),
  update: definition.update({
    PickedSort: ($, { sort }) => $.evolve({ sort }),
    PickedScale: ($, { scale }) => $.evolve({ scale }),
    DimmedFlat: ($, { on }) => $.evolve({ dim: on }),
    Hovered: ($, { week }) => $.evolve({ hover: week }),
    Nudged: ($, { delta }) => {
      if (delta === 0) {
        return $.evolve({ hover: -1 });
      }
      const base = $.model.hover < 0 ? WEEKS - 1 : $.model.hover;
      return $.evolve({ hover: clamp(base + delta, 0, WEEKS - 1) });
    },
  }),
};

type Model = typeof blockSmallMultiplesSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockSmallMultiplesSpec.props.Type
>;

const blockSmallMultiplesStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

function toSortId(sort: string): SortId {
  if (sort === 'growth' || sort === 'name') {
    return sort;
  }
  return 'latest';
}

export function blockSmallMultiplesView(model: Model) {
  const sort = toSortId(model.sort);
  const order = sortedClinics(sort);
  const at = model.hover >= 0 ? model.hover : WEEKS - 1;
  const total = TOTALS[at] ?? 0;
  return { sort, order, at, total, shared: model.scale === 'shared' };
}

type BlockSmallMultiplesStateUpdate = Component.Update<
  typeof blockSmallMultiplesSpec.model.Type,
  typeof blockSmallMultiplesSpec.message.Type,
  never,
  typeof blockSmallMultiplesSpec.props.Type
>;

export const blockSmallMultiplesState = {
  ...blockSmallMultiplesStateRaw,
  update: (
    $: BlockSmallMultiplesStateUpdate,
    message: typeof blockSmallMultiplesSpec.message.Type,
  ) => blockSmallMultiplesStateRaw.update($, message),
};
