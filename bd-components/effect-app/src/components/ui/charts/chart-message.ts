import { Schema } from "effect"
import { UiSchema } from "effect/ui"

/**
 * The messages of the time-series chart. They live in their own file so that
 * the children (`Line`, `LineLoadingPulse`, ...) can build them without
 * importing the shell.
 */
export const ChartMessage = UiSchema.TaggedEnum({
  Resized: { width: Schema.Number, height: Schema.Number },
  /** `status` / `animationDuration` / `revealSignature` changed (the React shell derives this during render). */
  InputsChanged: { status: Schema.String, animationDuration: Schema.Number, revealSignature: Schema.String },
  RevealFinished: {},
  /** The chart's clock started (for `onPhaseChange`'s first report). */
  Mounted: {},
  LoadingPulseComplete: {},
  /** A loading pulse / sweep transition of the series `dataKey` finished a cycle (its `onLoadingPulseCycleComplete`). */
  PulseCycle: { dataKey: Schema.String },
  RevealConcealComplete: {},
  /** One frame of the y-domain tween: the domains per axis. */
  YFrame: { domains: Schema.Any },
  YSettled: { domains: Schema.Any },
  /** The target domain changed while the chart is live. */
  TargetDomainChanged: {},
  /** `kind`: move | leave | down | up | touchstart | touchmove | touchend. `x` is chart-local, `x2` the second finger. */
  Pointer: { kind: Schema.String, x: Schema.Number, x2: Schema.optional(Schema.Number), y: Schema.optional(Schema.Number) },
  SweepPassComplete: {},
  ClearSelection: {},
  TooltipBoxFlipped: { flipped: Schema.Boolean },
  TooltipBoxExited: {},
  /** A child's own state changed (the brush): `state` is stored by `id` in `ctx.brush`; `selections` go to the owner as `ChildEvent`s. */
  BrushUpdated: { id: Schema.String, state: Schema.Any, selections: Schema.Any }
})
export type ChartMessage = typeof ChartMessage.Type
