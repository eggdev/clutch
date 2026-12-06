import {
  COHORTS,
  afterMonths,
  clamp,
  fmtInt,
  fmtPct,
  pctOf,
  segmentById,
} from '@repo/design-system/ui/block-cohort-retention-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockCohortRetentionModel = Schema.Struct({
  segment: Schema.String,
  view: Schema.String,
  cohort: Schema.Number,
  month: Schema.Number,
  heatCohort: Schema.Number,
  heatMonth: Schema.Number,
});

export type BlockCohortRetentionModelType = typeof BlockCohortRetentionModel.Type;

export const BlockCohortRetentionMessage = UiSchema.TaggedEnum({
  PickedSegment: { id: Schema.String },
  PickedView: { id: Schema.String },
  CurveFocus: { cohort: Schema.Number, month: Schema.Number },
  CurveMoved: { dCohort: Schema.Number, dMonth: Schema.Number },
  CurveLeft: {},
  CellFocused: { cohort: Schema.Number, month: Schema.Number },
});

export type BlockCohortRetentionMessageType = typeof BlockCohortRetentionMessage.Type;

export const blockCohortRetentionSpec = {
  name: 'BlockCohortRetention',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: BlockCohortRetentionModel,
  message: BlockCohortRetentionMessage,
} as const;

const definition = Component.define(blockCohortRetentionSpec);

const blockCohortRetentionStateRaw = {
  init: definition.init(() => ({
    segment: 'all',
    view: 'heatmap',
    cohort: -1,
    month: -1,
    heatCohort: -1,
    heatMonth: -1,
  })),
  update: definition.update({
    PickedSegment: ($, { id }) => $.evolve({ segment: id }),
    PickedView: ($, { id }) => $.evolve({ view: id, cohort: -1, month: -1 }),
    CurveFocus: ($, { cohort, month }) =>
      $.model.cohort === cohort && $.model.month === month ? $.model : $.evolve({ cohort, month }),
    CurveMoved: ($, { dCohort, dMonth }) => {
      const seg = segmentById($.model.segment);
      const cohort =
        $.model.cohort < 0 ? 0 : clamp($.model.cohort + dCohort, 0, COHORTS.length - 1);
      const reach = (seg.kept[cohort]?.length ?? 1) - 1;
      const month = $.model.month < 0 ? 1 : clamp($.model.month + dMonth, 0, reach);
      return $.evolve({ cohort, month: Math.min(month, reach) });
    },
    CurveLeft: ($) => ($.model.cohort < 0 ? $.model : $.evolve({ cohort: -1, month: -1 })),
    CellFocused: ($, { cohort, month }) => $.evolve({ heatCohort: cohort, heatMonth: month }),
  }),
};

export function blockCohortRetentionView(model: BlockCohortRetentionModelType) {
  const seg = segmentById(model.segment);
  const stats = [1, 3, 6].map((m) => ({
    m,
    ...afterMonths(seg, m),
  }));

  let best = 0;
  for (let i = 0; i < COHORTS.length; i++) {
    if (seg.kept[i]?.[3] !== undefined && pctOf(seg, i, 3) > pctOf(seg, best, 3)) {
      best = i;
    }
  }
  const bestLabel = COHORTS[best] ?? COHORTS[0];
  const headline = `${bestLabel} signups hold best: ${fmtPct(pctOf(seg, best, 3), 1)} still book after three months.`;

  const curveFocused =
    model.cohort >= 0 && model.month >= 0 && seg.kept[model.cohort]?.[model.month] !== undefined;
  const heatFocused =
    model.heatCohort >= 0 &&
    model.heatMonth >= 0 &&
    seg.kept[model.heatCohort]?.[model.heatMonth] !== undefined;

  const summaryFor = (cohort: number, month: number) => {
    const pct = pctOf(seg, cohort, month);
    const kept = seg.kept[cohort]?.[month] ?? 0;
    const size = seg.size[cohort] ?? 0;
    return {
      title: `${COHORTS[cohort] ?? ''} signups`,
      month: String(month),
      pctText: fmtPct(pct, 1),
      clinicsText: `${fmtInt(kept)} of ${fmtInt(size)}`,
    };
  };

  return { seg, stats, headline, curveFocused, heatFocused, summaryFor };
}

type BlockCohortRetentionStateUpdate = Component.Update<
  typeof blockCohortRetentionSpec.model.Type,
  typeof blockCohortRetentionSpec.message.Type,
  never,
  typeof blockCohortRetentionSpec.props.Type
>;

export const blockCohortRetentionState = {
  ...blockCohortRetentionStateRaw,
  update: (
    $: BlockCohortRetentionStateUpdate,
    message: typeof blockCohortRetentionSpec.message.Type,
  ) => blockCohortRetentionStateRaw.update($, message),
};
