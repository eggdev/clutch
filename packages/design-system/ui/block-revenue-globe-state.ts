import { beatSubscription } from '@repo/design-system/ui/agent-kit';
import {
  CITIES,
  HQ_UNIT,
  NOW,
  PAYMENTS,
  REGIONS,
  clock,
  hourly,
  tally,
  usd,
} from '@repo/design-system/ui/block-revenue-globe-data';
import {
  LAND_DOTS,
  clamp,
  rotate,
  slerp,
  unit,
} from '@repo/design-system/ui/block-revenue-globe-geo';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const GLOBE_HOME = { yaw: -0.05, pitch: 0.5, zoom: 1 } as const;
const FOCUS_ZOOM = 1.35;
const REPLAY_STEP_MIN = 30;
const REPLAY_TICK_MS = 50;

export const BlockRevenueGlobeMessage = UiSchema.TaggedEnum({
  Select: { city: Schema.String },
  Replay: {},
  ReplayTick: {},
  Seek: { to: Schema.Number },
  ToggleSpin: {},
  Turned: { dyaw: Schema.Number, dpitch: Schema.Number },
  Zoom: { dir: Schema.String },
  Reset: {},
});

export const blockRevenueGlobeSpec = {
  name: 'DesignSystemBlockRevenueGlobe',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    t: Schema.Number,
    replaying: Schema.Boolean,
    spin: Schema.Boolean,
    city: Schema.String,
    yaw: Schema.Number,
    pitch: Schema.Number,
    zoom: Schema.Number,
  }),
  message: BlockRevenueGlobeMessage,
} as const;

const definition = Component.define(blockRevenueGlobeSpec);
const Message = BlockRevenueGlobeMessage;

const cityIndex = (name: string) => CITIES.findIndex((c) => c.name === name);

const state = {
  init: definition.init(() => ({
    t: NOW,
    replaying: false,
    spin: true,
    city: '',
    yaw: GLOBE_HOME.yaw,
    pitch: GLOBE_HOME.pitch,
    zoom: GLOBE_HOME.zoom,
  })),
  update: definition.update({
    Select: ($, { city }) => {
      const ci = cityIndex(city);
      const c = CITIES[ci];
      if (ci < 0 || c === undefined) {
        return $.evolve({ city: '', zoom: GLOBE_HOME.zoom });
      }
      return $.evolve({
        city,
        yaw: (-c.lon * Math.PI) / 180,
        pitch: (clamp(c.lat, -60, 60) * Math.PI) / 180,
        zoom: FOCUS_ZOOM,
      });
    },
    Replay: ($) => $.evolve({ t: 0, replaying: true }),
    ReplayTick: ($) => {
      if (!$.model.replaying) {
        return $.model;
      }
      const next = $.model.t + REPLAY_STEP_MIN;
      return next >= NOW ? $.evolve({ t: NOW, replaying: false }) : $.evolve({ t: next });
    },
    Seek: ($, { to }) => $.evolve({ t: clamp(Math.round(to), 0, NOW), replaying: false }),
    ToggleSpin: ($) => $.evolve({ spin: !$.model.spin }),
    Turned: ($, { dyaw, dpitch }) =>
      $.evolve({
        yaw: $.model.yaw + dyaw,
        pitch: clamp($.model.pitch + dpitch, -1.25, 1.25),
      }),
    Zoom: ($, { dir }) =>
      $.evolve({
        zoom: clamp($.model.zoom * (dir === 'in' ? 1.3 : 1 / 1.3), 0.8, 3),
      }),
    Reset: ($) =>
      $.evolve({
        city: '',
        yaw: GLOBE_HOME.yaw,
        pitch: GLOBE_HOME.pitch,
        zoom: GLOBE_HOME.zoom,
      }),
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    beatSubscription(
      'block-revenue-globe-replay',
      model.replaying,
      [model.t],
      REPLAY_TICK_MS,
      Message.ReplayTick(),
    ),
  ]),
};

type Model = typeof blockRevenueGlobeSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockRevenueGlobeSpec.props.Type
>;

const blockRevenueGlobeStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

export type GlobeScene = {
  readonly cx: number;
  readonly cy: number;
  readonly radius: number;
  readonly dots: ReadonlyArray<{ readonly x: number; readonly y: number; readonly alpha: number }>;
  readonly arcs: ReadonlyArray<{ readonly d: string; readonly color: string }>;
  readonly cities: ReadonlyArray<{
    readonly name: string;
    readonly x: number;
    readonly y: number;
    readonly r: number;
    readonly color: string;
    readonly chosen: boolean;
    readonly dim: boolean;
  }>;
  readonly hq: { readonly x: number; readonly y: number } | null;
};

export function buildGlobeScene(model: Model, width: number, height: number): GlobeScene {
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.44 * model.zoom;
  const proj = (p: readonly [number, number, number], lift = 1) => {
    const [rx, ry, rz] = rotate(p[0] * lift, p[1] * lift, p[2] * lift, model.yaw, model.pitch);
    return { x: cx + rx * radius, y: cy - ry * radius, z: rz };
  };

  const dots: Array<{ readonly x: number; readonly y: number; readonly alpha: number }> = [];
  for (const d of LAND_DOTS) {
    const [rx, ry, rz] = rotate(d[0], d[1], d[2], model.yaw, model.pitch);
    if (rz <= 0.03) {
      continue;
    }
    dots.push({
      x: cx + rx * radius,
      y: cy - ry * radius,
      alpha: Number((0.16 + 0.62 * rz ** 0.7).toFixed(2)),
    });
  }

  const totals = tally(model.t);
  const most = Math.max(1, ...totals.byCity.map((c) => c.revenue));

  const recentPayments = PAYMENTS.filter((p) => p.at <= model.t && p.at > model.t - 90).slice(-8);
  const arcs: Array<{ readonly d: string; readonly color: string }> = [];
  for (const p of recentPayments) {
    const c = CITIES[p.city];
    if (c === undefined) {
      continue;
    }
    const from = unit(c.lon, c.lat);
    const pts: Array<string> = [];
    for (let k = 0; k <= 12; k++) {
      const s = k / 12;
      const pt = proj(slerp(from, HQ_UNIT, s), 1 + 0.16 * Math.sin(Math.PI * s));
      if (pt.z > 0) {
        pts.push(`${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
      }
    }
    if (pts.length > 1) {
      arcs.push({ d: `M ${pts.join(' L ')}`, color: REGIONS[c.region].color });
    }
  }

  const cityDots: Array<GlobeScene['cities'][number]> = [];
  for (const [i, c] of CITIES.entries()) {
    const p = proj(unit(c.lon, c.lat));
    if (p.z <= 0.04) {
      continue;
    }
    const rev = totals.byCity[i]?.revenue ?? 0;
    const r = 2.6 + 2.6 * Math.sqrt(rev / most);
    const chosen = model.city === c.name;
    cityDots.push({
      name: c.name,
      x: p.x,
      y: p.y,
      r,
      color: REGIONS[c.region].color,
      chosen,
      dim: model.city !== '' && !chosen,
    });
  }

  const hqProj = proj(HQ_UNIT);
  return {
    cx,
    cy,
    radius,
    dots,
    arcs,
    cities: cityDots,
    hq: hqProj.z > 0 ? { x: hqProj.x, y: hqProj.y } : null,
  };
}

export function blockRevenueGlobeView(model: Model) {
  const { t } = model;
  const totals = tally(t);
  const ranked = CITIES.map((c, i) => ({
    c,
    i,
    revenue: totals.byCity[i]?.revenue ?? 0,
    count: totals.byCity[i]?.count ?? 0,
  })).toSorted((a, b) => b.revenue - a.revenue || a.i - b.i);
  const top = ranked.slice(0, 6);
  const topMax = Math.max(1, top[0]?.revenue ?? 1);
  const hours = hourly(t);
  const hourMax = Math.max(1, ...hourly(NOW).sums);
  const chosen = cityIndex(model.city);
  const inReplay = model.replaying || t < NOW;
  const chosenStats = totals.byCity[chosen];
  let status = `${top[0]?.c.name ?? 'London'} has sent the most so far. ${usd(totals.revenue)} by ${clock(t)}.`;
  if (chosen >= 0 && chosenStats !== undefined) {
    status = `${model.city} selected. ${usd(chosenStats.revenue)} from ${chosenStats.count} payments by ${clock(t)}.`;
  } else if (totals.count === 0) {
    status = `No payments yet at ${clock(t)}.`;
  }

  return { t, totals, ranked, top, topMax, hours, hourMax, inReplay, status };
}

type BlockRevenueGlobeStateUpdate = Component.Update<
  typeof blockRevenueGlobeSpec.model.Type,
  typeof blockRevenueGlobeSpec.message.Type,
  never,
  typeof blockRevenueGlobeSpec.props.Type
>;

export const blockRevenueGlobeState = {
  ...blockRevenueGlobeStateRaw,
  update: ($: BlockRevenueGlobeStateUpdate, message: typeof blockRevenueGlobeSpec.message.Type) =>
    blockRevenueGlobeStateRaw.update($, message),
};
