import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const swipeActionSlotSchema = Schema.Literals([
  'leadingPrimary',
  'leadingSecondary',
  'trailingPrimary',
  'trailingSecondary',
]);
export type SwipeActionSlot = typeof swipeActionSlotSchema.Type;

export type SwipeActionTone = 'accent' | 'success' | 'warning' | 'danger';

export type SwipeRowCapabilities = {
  readonly hasLeadingPrimary: boolean;
  readonly hasLeadingSecondary: boolean;
  readonly hasTrailingPrimary: boolean;
  readonly hasTrailingSecondary: boolean;
};

/** Distance (pt) to arm Stage 1 (short swipe). */
export const swipeShortThreshold = 68;
/** Distance (pt) to arm Stage 2 (long swipe). */
export const swipeLongThreshold = 148;
/** Minimum distance (pt) for a high-velocity flick to trigger Stage 1. */
export const swipeFlickDistance = 32;
/** Velocity (pt/ms) required for a brisk flick to commit Stage 1. */
export const swipeFlickVelocity = 0.55;
/** Soft damping start and hard travel cap for active edges. */
const softLimit = 168;
const hardLimit = 212;
/** Rubber-band resistance factor and cap for disabled edges. */
const disabledResistance = 0.14;
const disabledLimit = 20;

export const swipeRowMessage = UiSchema.TaggedEnum({
  DragMoved: { dx: Schema.Number },
  DragReleased: { dx: Schema.Number, vx: Schema.Number },
  Clear: {},
});

export const swipeRowEvents = UiSchema.TaggedEnum({
  Triggered: { slot: swipeActionSlotSchema },
});

export const swipeRowSpec = {
  name: 'SwipeRow',
  props: Schema.Struct({
    hasLeadingPrimary: Schema.Boolean,
    hasLeadingSecondary: Schema.Boolean,
    hasTrailingPrimary: Schema.Boolean,
    hasTrailingSecondary: Schema.Boolean,
  }),
  model: Schema.Struct({
    dragX: Schema.Number,
    dragging: Schema.Boolean,
    armed: Schema.NullOr(swipeActionSlotSchema),
  }),
  message: swipeRowMessage,
  events: swipeRowEvents,
} as const;

export type SwipeRowModel = typeof swipeRowSpec.model.Type;

export function initialSwipeRowModel(): SwipeRowModel {
  return { dragX: 0, dragging: false, armed: null };
}

/** Applies 1:1 tracking up to softLimit, rubber-banding past max travel or on disabled edges. */
export function applySwipeResistance(rawDx: number, caps: SwipeRowCapabilities): number {
  if (rawDx === 0) {
    return 0;
  }
  const sign = rawDx > 0 ? 1 : -1;
  const enabled = rawDx > 0 ? caps.hasLeadingPrimary : caps.hasTrailingPrimary;
  const abs = Math.abs(rawDx);
  if (!enabled) {
    return sign * Math.min(disabledLimit, abs * disabledResistance);
  }
  if (abs <= softLimit) {
    return rawDx;
  }
  return sign * Math.min(hardLimit, softLimit + (abs - softLimit) * 0.25);
}

/** Resolves which dual-threshold stage is currently armed for a given damped drag offset. */
export function resolveArmedSwipeSlot(
  dragX: number,
  caps: SwipeRowCapabilities,
): SwipeActionSlot | null {
  if (dragX > 0) {
    if (caps.hasLeadingSecondary && dragX >= swipeLongThreshold) {
      return 'leadingSecondary';
    }
    return caps.hasLeadingPrimary && dragX >= swipeShortThreshold ? 'leadingPrimary' : null;
  }
  if (dragX < 0) {
    if (caps.hasTrailingSecondary && dragX <= -swipeLongThreshold) {
      return 'trailingSecondary';
    }
    return caps.hasTrailingPrimary && dragX <= -swipeShortThreshold ? 'trailingPrimary' : null;
  }
  return null;
}

/** Resolves which action commits on release, combining distance thresholds and brisk flick velocity. */
export function resolveSwipeRelease(
  rawDx: number,
  vx: number,
  caps: SwipeRowCapabilities,
): SwipeActionSlot | null {
  const damped = applySwipeResistance(rawDx, caps);
  const byDistance = resolveArmedSwipeSlot(damped, caps);
  if (byDistance !== null) {
    return byDistance;
  }
  if (caps.hasLeadingPrimary && rawDx >= swipeFlickDistance && vx >= swipeFlickVelocity) {
    return 'leadingPrimary';
  }
  if (caps.hasTrailingPrimary && rawDx <= -swipeFlickDistance && vx <= -swipeFlickVelocity) {
    return 'trailingPrimary';
  }
  return null;
}
