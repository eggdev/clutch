import {
  channels,
  findChannelId,
  journeyOptions,
  totals,
} from '@repo/design-system/ui/block-journey-flow-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockJourneyFlowMessage = UiSchema.TaggedEnum({
  PickedChannel: { value: Schema.String },
  Hovered: { hit: Schema.String },
  Clicked: { hit: Schema.String },
  Focused: {},
  Blurred: {},
  Key: { key: Schema.String },
});

export const blockJourneyFlowSpec = {
  name: 'DesignSystemBlockJourneyFlow',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    channel: Schema.String,
    hover: Schema.String,
    focused: Schema.Boolean,
    active: Schema.String,
    pinned: Schema.String,
  }),
  message: BlockJourneyFlowMessage,
} as const;

const definition = Component.define(blockJourneyFlowSpec);

export type BlockJourneyFlowModel = (typeof blockJourneyFlowSpec)['model']['Type'];

const blockJourneyFlowStateRaw = {
  init: definition.init(() => ({
    channel: 'all',
    hover: '',
    focused: false,
    active: '',
    pinned: '',
  })),
  update: definition.update({
    PickedChannel: ($, { value }) =>
      $.evolve({
        channel: value === 'all' || findChannelId(value) !== undefined ? value : 'all',
        pinned: '',
      }),
    Hovered: ($, { hit }) => $.evolve({ hover: hit }),
    Clicked: ($, { hit }) =>
      $.evolve({
        pinned: $.model.pinned === hit ? '' : hit,
        active: hit,
      }),
    Focused: ($) =>
      $.evolve({
        focused: true,
        active: $.model.active === '' ? (journeyOptions[0] ?? '') : $.model.active,
      }),
    Blurred: ($) => $.evolve({ focused: false }),
    Key: ($, { key }) => {
      const at = Math.max(0, journeyOptions.indexOf($.model.active));
      if (key === 'Escape') {
        return $.evolve({ pinned: '', active: '', hover: '' });
      }
      if (key === 'Enter' || key === ' ') {
        return $.evolve({
          pinned: $.model.pinned === $.model.active ? '' : $.model.active,
        });
      }
      let next = at;
      if (key === 'ArrowDown' || key === 'ArrowRight') {
        next = at + 1;
      } else if (key === 'ArrowUp' || key === 'ArrowLeft') {
        next = at - 1;
      } else if (key === 'Home') {
        next = 0;
      } else if (key === 'End') {
        next = journeyOptions.length - 1;
      }
      const clamped = Math.min(journeyOptions.length - 1, Math.max(0, next));
      return $.evolve({
        active: journeyOptions[clamped] ?? '',
        hover: '',
      });
    },
  }),
};

export function blockJourneyFlowView(model: BlockJourneyFlowModel) {
  const tab = model.channel;
  let trace = '';
  if (model.hover !== '') {
    trace = model.hover;
  } else if (model.focused && model.active !== '') {
    trace = model.active;
  } else if (model.pinned !== '') {
    trace = model.pinned;
  } else if (tab !== 'all') {
    trace = `c:${tab}`;
  }
  const tracedChannel = trace.startsWith('c:') ? findChannelId(trace.slice(2)) : undefined;
  const kpiChannel = tracedChannel ?? (tab === 'all' ? undefined : findChannelId(tab));
  const visited = kpiChannel === undefined ? totals[0] : channels[kpiChannel].steps[0];
  const attended = kpiChannel === undefined ? totals[4] : channels[kpiChannel].steps[4];
  return { tab, trace, tracedChannel, visited, attended };
}

type BlockJourneyFlowStateUpdate = Component.Update<
  typeof blockJourneyFlowSpec.model.Type,
  typeof blockJourneyFlowSpec.message.Type,
  never,
  typeof blockJourneyFlowSpec.props.Type
>;

export const blockJourneyFlowState = {
  ...blockJourneyFlowStateRaw,
  update: ($: BlockJourneyFlowStateUpdate, message: typeof blockJourneyFlowSpec.message.Type) =>
    blockJourneyFlowStateRaw.update($, message),
};
