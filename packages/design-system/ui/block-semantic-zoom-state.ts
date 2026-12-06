import {
  ASPECT,
  WORLD_H,
  WORLD_W,
  mapNode,
  pathTo,
} from '@repo/design-system/ui/block-semantic-zoom-data';
import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export type Cam = {
  readonly x: number;
  readonly y: number;
  readonly w: number;
};

export const MIN_W = 25;
export const MAX_W = 1400;
export const STEP = 1.4;
export const FLIGHT = 0.6;
export const MARGIN = 1.16;
export const TEAM_FONT = 19;
export const TEAM_FADE = [118, 160] as const;
export const PROJECT_READABLE = [2.72, 5.44] as const;
export const ROWS_READABLE = [187, 294] as const;
export const TOUR = ['team-2', 'team-2-p0', 'team-2-p0-t1', 'team-0', 'root'] as const;
export const DWELL_MS = 1800;

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const readable = (px: number, from: number, to: number) => clamp((px - from) / (to - from), 0, 1);

export const lodOpacity = (kind: string, unit: number, pxPerUnit: number) => {
  if (kind === 'team') {
    return 1 - readable(TEAM_FONT * pxPerUnit, TEAM_FADE[0], TEAM_FADE[1]);
  }
  if (kind === 'proj') {
    return readable(unit * pxPerUnit, PROJECT_READABLE[0], PROJECT_READABLE[1]);
  }
  return readable(unit * pxPerUnit, ROWS_READABLE[0], ROWS_READABLE[1]);
};

export const centerOf = (c: Cam) => ({ x: c.x + c.w / 2, y: c.y + (c.w * ASPECT) / 2 });
export const camAt = (cx: number, cy: number, w: number): Cam => ({
  x: cx - w / 2,
  y: cy - (w * ASPECT) / 2,
  w,
});

export const frameOf = (id: string): Cam => {
  const n = mapNode(id);
  if (n.kind === 'root') {
    return { x: 0, y: 0, w: WORLD_W };
  }
  if (n.kind === 'task' && n.parent !== null) {
    return frameOf(n.parent);
  }
  return camAt(n.x + n.w / 2, n.y + n.h / 2, Math.max(n.w * MARGIN, (n.h * MARGIN) / ASPECT));
};

export const limitCam = (c: Cam): Cam => {
  const w = clamp(c.w, MIN_W, MAX_W);
  const mid = centerOf(c);
  return camAt(clamp(mid.x, 0, WORLD_W), clamp(mid.y, 0, WORLD_H), w);
};

export const zoomAt = (c: Cam, factor: number, fx: number, fy: number): Cam => {
  const w = clamp(c.w / factor, MIN_W, MAX_W);
  const ax = c.x + fx * c.w;
  const ay = c.y + fy * c.w * ASPECT;
  return { x: ax - fx * w, y: ay - fy * w * ASPECT, w };
};

export const zoomText = (c: Cam) => `${(WORLD_W / c.w).toFixed(1)}x`;
export const ancestorAt = (id: string, depth: number) => pathTo(id)[depth]?.id;

export function findSiblingNode(selected: string, dx: number, dy: number) {
  const here = mapNode(selected);
  const cx = here.x + here.w / 2;
  const cy = here.y + here.h / 2;
  let best: ReturnType<typeof mapNode> | undefined;
  let bestScore = Infinity;
  for (const id of mapNode(here.parent ?? 'root').children) {
    if (id === selected) {
      continue;
    }
    const s = mapNode(id);
    const ox = s.x + s.w / 2 - cx;
    const oy = s.y + s.h / 2 - cy;
    const along = ox * dx + oy * dy;
    if (along <= 0.5) {
      continue;
    }
    const across = Math.abs(dx === 0 ? ox : oy);
    const score = along + 2 * across;
    if (score < bestScore) {
      best = s;
      bestScore = score;
    }
  }
  return best;
}

export const BlockSemanticZoomMessage = UiSchema.TaggedEnum({
  State: {
    selected: Schema.String,
    focus: Schema.String,
    zoom: Schema.String,
    touring: Schema.Boolean,
  },
  FlyInto: { id: Schema.String },
  ZoomBy: { factor: Schema.Number },
  ToggleTour: {},
  TourStep: { step: Schema.Number },
});

export const blockSemanticZoomSpec = {
  name: 'DesignSystemBlockSemanticZoom',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    selected: Schema.String,
    focus: Schema.String,
    zoom: Schema.String,
    touring: Schema.Boolean,
    camX: Schema.Number,
    camY: Schema.Number,
    camW: Schema.Number,
    tourStep: Schema.Number,
  }),
  message: BlockSemanticZoomMessage,
} as const;

const definition = Component.define(blockSemanticZoomSpec);
const Message = BlockSemanticZoomMessage;

const applyFlyInto = (id: string, cameFrom?: string) => {
  const n = mapNode(id);
  const cam = limitCam(frameOf(id));
  if (n.kind === 'task' && n.parent !== null) {
    return {
      focus: n.parent,
      selected: id,
      camX: cam.x,
      camY: cam.y,
      camW: cam.w,
      zoom: zoomText(cam),
    };
  }
  const selected =
    cameFrom !== undefined && n.children.includes(cameFrom) ? cameFrom : (n.children[0] ?? id);
  return {
    focus: id,
    selected,
    camX: cam.x,
    camY: cam.y,
    camW: cam.w,
    zoom: zoomText(cam),
  };
};

const state = {
  init: definition.init(() => ({
    selected: 'team-0',
    focus: 'root',
    zoom: '1.0x',
    touring: false,
    camX: 0,
    camY: 0,
    camW: WORLD_W,
    tourStep: 0,
  })),
  update: definition.update({
    State: ($, { selected, focus, zoom, touring }) => $.evolve({ selected, focus, zoom, touring }),
    FlyInto: ($, { id }) => $.evolve({ ...applyFlyInto(id), touring: false }),
    ZoomBy: ($, { factor }) => {
      const next = limitCam(
        zoomAt({ x: $.model.camX, y: $.model.camY, w: $.model.camW }, factor, 0.5, 0.5),
      );
      return $.evolve({
        camX: next.x,
        camY: next.y,
        camW: next.w,
        zoom: zoomText(next),
        touring: false,
      });
    },
    ToggleTour: ($) => {
      if ($.model.touring) {
        return $.evolve({ touring: false });
      }
      const first = TOUR[0];
      return $.evolve({ ...applyFlyInto(first), touring: true, tourStep: 0 });
    },
    TourStep: ($, { step }) => {
      if (!$.model.touring || step >= TOUR.length) {
        return $.evolve({ touring: false });
      }
      const targetId = TOUR[step] ?? 'root';
      return $.evolve({ ...applyFlyInto(targetId), tourStep: step });
    },
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    model.touring &&
      Subscription.make('block-semantic-zoom-tour', model.tourStep, (step) =>
        Stream.fromEffect(Effect.sleep(`${DWELL_MS} millis`)).pipe(
          Stream.as(Message.TourStep({ step: step + 1 })),
        ),
      ),
  ]),
};

type Model = typeof blockSemanticZoomSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockSemanticZoomSpec.props.Type
>;

const blockSemanticZoomStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

type BlockSemanticZoomStateUpdate = Component.Update<
  typeof blockSemanticZoomSpec.model.Type,
  typeof blockSemanticZoomSpec.message.Type,
  never,
  typeof blockSemanticZoomSpec.props.Type
>;

export const blockSemanticZoomState = {
  ...blockSemanticZoomStateRaw,
  update: ($: BlockSemanticZoomStateUpdate, message: typeof blockSemanticZoomSpec.message.Type) =>
    blockSemanticZoomStateRaw.update($, message),
};
