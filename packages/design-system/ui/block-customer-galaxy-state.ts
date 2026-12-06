import {
  GALAXY_N,
  clamp,
  galaxyAccounts,
  galaxyClusterColor,
  galaxyUsd,
  resolveGalaxyGroup,
} from '@repo/design-system/ui/block-customer-galaxy-data';
import { galaxyLayoutOf } from '@repo/design-system/ui/block-customer-galaxy-layout';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockCustomerGalaxyModel = Schema.Struct({
  group: Schema.String,
  rank: Schema.String,
  cluster: Schema.String,
  account: Schema.Number,
  yaw: Schema.Number,
  pitch: Schema.Number,
  zoom: Schema.Number,
});

export type BlockCustomerGalaxyModelType = typeof BlockCustomerGalaxyModel.Type;

export const BlockCustomerGalaxyMessage = UiSchema.TaggedEnum({
  SetGroup: { group: Schema.String },
  SetRank: { rank: Schema.String },
  Fly: { cluster: Schema.String },
  Pick: { account: Schema.Number },
  Back: {},
  Zoom: { dir: Schema.String },
  Turned: { dyaw: Schema.Number, dpitch: Schema.Number },
});

export type BlockCustomerGalaxyMessageType = typeof BlockCustomerGalaxyMessage.Type;

export const blockCustomerGalaxySpec = {
  name: 'BlockCustomerGalaxy',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: BlockCustomerGalaxyModel,
  message: BlockCustomerGalaxyMessage,
} as const;

const definition = Component.define(blockCustomerGalaxySpec);

const state = {
  init: definition.init(() => ({
    group: 'plan',
    rank: 'revenue',
    cluster: '',
    account: -1,
    yaw: 0,
    pitch: 0,
    zoom: 1,
  })),
  update: definition.update({
    SetGroup: ($, { group }) => $.evolve({ group, cluster: '', account: -1, zoom: 1 }),
    SetRank: ($, { rank }) => $.evolve({ rank }),
    Fly: ($, { cluster }) => $.evolve({ cluster, account: -1 }),
    Pick: ($, { account }) => {
      if (account < 0) {
        return $.evolve({ account: -1 });
      }
      const layout = galaxyLayoutOf(resolveGalaxyGroup($.model.group));
      const clusterIndex = layout.of[account] ?? 0;
      const cluster = layout.clusters[clusterIndex]?.key ?? '';
      return $.evolve({ account, cluster });
    },
    Back: ($) =>
      $.model.account >= 0
        ? $.evolve({ account: -1 })
        : $.evolve({ cluster: '', account: -1, yaw: 0, pitch: 0, zoom: 1 }),
    Zoom: ($, { dir }) =>
      $.evolve({
        zoom: clamp(dir === 'in' ? $.model.zoom * 1.35 : $.model.zoom / 1.35, 0.6, 12),
      }),
    Turned: ($, { dyaw, dpitch }) =>
      $.evolve({
        yaw: $.model.yaw + dyaw,
        pitch: clamp($.model.pitch + dpitch, -1.2, 1.2),
      }),
  }),
};

type Update = Component.Update<
  typeof blockCustomerGalaxySpec.model.Type,
  typeof BlockCustomerGalaxyMessage.Type,
  never,
  typeof blockCustomerGalaxySpec.props.Type
>;
const blockCustomerGalaxyStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof BlockCustomerGalaxyMessage.Type) => state.update($, message),
};

export function blockCustomerGalaxyView(model: BlockCustomerGalaxyModelType) {
  const group = resolveGalaxyGroup(model.group);
  const layout = galaxyLayoutOf(group);
  const { clusters } = layout;
  const flown = clusters.find((c) => c.key === model.cluster);
  const picked = model.account >= 0 ? (galaxyAccounts[model.account] ?? null) : null;
  const many = clusters.length > 1;

  const ranked = clusters
    .map((c, i) => ({ c, color: galaxyClusterColor(group, c.key, i) }))
    .toSorted((a, b) =>
      model.rank === 'revenue' ? b.c.revenue - a.c.revenue : b.c.count - a.c.count,
    );
  const top = Math.max(
    1,
    ...ranked.map((r) => (model.rank === 'revenue' ? r.c.revenue : r.c.count)),
  );

  let status = `${GALAXY_N} accounts in one cloud.`;
  if (picked !== null) {
    status = `${picked.name}: ${galaxyUsd(picked.revenue)} a month, ${picked.health.toLowerCase()}, ${picked.plan} plan.`;
  } else if (flown !== undefined) {
    status = `${flown.label}: ${flown.count} accounts, ${galaxyUsd(flown.revenue)} a month. Up and down step through its largest accounts.`;
  } else if (many) {
    status = `${GALAXY_N} accounts in ${clusters.length} clusters by ${group}.`;
  }

  return { group, layout, clusters, flown, picked, many, ranked, top, status };
}

type BlockCustomerGalaxyStateUpdate = Component.Update<
  typeof blockCustomerGalaxySpec.model.Type,
  typeof blockCustomerGalaxySpec.message.Type,
  never,
  typeof blockCustomerGalaxySpec.props.Type
>;

export const blockCustomerGalaxyState = {
  ...blockCustomerGalaxyStateRaw,
  update: (
    $: BlockCustomerGalaxyStateUpdate,
    message: typeof blockCustomerGalaxySpec.message.Type,
  ) => blockCustomerGalaxyStateRaw.update($, message),
};
