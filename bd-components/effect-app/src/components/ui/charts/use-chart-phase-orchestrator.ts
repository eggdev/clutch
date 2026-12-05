import { type ChartPhase, type ChartStatus, resolveRestingChartPhase } from "./chart-phase";

// The phase state machine of `useChartPhaseOrchestrator`, as pure functions.
// The React hook keeps the phase in state and derives the transitions during
// render; the chart shell (`time-series-chart-shell.ts`) keeps it in the model
// and applies the same functions in `update` (props changes arrive as
// `InputsChanged`, animation results as the `notify*` equivalents).

/**
 * Phase the reveal starts from on mount (or the resting phase when skipped).
 * A zero-duration reveal starts at rest: passing through "revealing" would
 * only cost a timer-driven re-render after the first paint.
 */
export function resolveInitialChartPhase(
  chartStatus: ChartStatus,
  skipEnterReveal: boolean,
  animationDuration: number
): ChartPhase {
  if (chartStatus === "ready" && !skipEnterReveal && animationDuration > 0) {
    return "revealing";
  }
  return resolveRestingChartPhase(chartStatus);
}

/** Series data plotted for a phase: skeleton while loading / exiting. */
export function resolvePlotData<T>(
  chartPhase: ChartPhase,
  chartStatus: ChartStatus,
  skeletonData: T,
  targetData: T
): T {
  if (chartPhase === "exiting") {
    return skeletonData;
  }
  if (chartPhase === "loading" && chartStatus === "loading") {
    return skeletonData;
  }
  return targetData;
}

export interface PhaseInputs {
  chartStatus: ChartStatus;
  chartPhase: ChartPhase;
  animationDuration: number;
  revealSignature: string;
  skipEnterReveal: boolean;
}

export interface PhaseTransition {
  nextPhase: ChartPhase;
  resetLoaded: boolean;
  bumpConceal: boolean;
  bumpReveal: boolean;
}

export function phaseInputsEqual(a: PhaseInputs, b: PhaseInputs): boolean {
  return (
    a.chartStatus === b.chartStatus &&
    a.chartPhase === b.chartPhase &&
    a.animationDuration === b.animationDuration &&
    a.revealSignature === b.revealSignature &&
    a.skipEnterReveal === b.skipEnterReveal
  );
}

/** loading ↔ ready status flip: the phase to enter, or null when unchanged. */
export function resolveStatusTransition(
  prevStatus: ChartStatus,
  chartStatus: ChartStatus,
  animationDuration: number,
  yDomainTweenDuration: number
): { phase: ChartPhase; conceal: boolean } | null {
  if (chartStatus === "ready" && prevStatus === "loading") {
    if (animationDuration > 0) {
      return { phase: "exiting", conceal: false };
    }
    return {
      phase: yDomainTweenDuration <= 0 ? "revealing" : "gridTweenReady",
      conceal: false,
    };
  }
  if (chartStatus === "loading" && prevStatus === "ready") {
    if (animationDuration > 0) {
      return { phase: "exitingReady", conceal: true };
    }
    return {
      phase: yDomainTweenDuration <= 0 ? "loading" : "gridTweenLoading",
      conceal: false,
    };
  }
  return null;
}

/** Motion replay (Studio motion URL state / duration change) while resting. */
export function shouldReplayReveal(prev: PhaseInputs, next: PhaseInputs): boolean {
  if (next.skipEnterReveal || next.chartStatus !== "ready") {
    return false;
  }
  if (next.chartPhase !== "ready") {
    return false;
  }
  return (
    prev.animationDuration !== next.animationDuration ||
    prev.revealSignature !== next.revealSignature ||
    prev.skipEnterReveal !== next.skipEnterReveal
  );
}

/**
 * Pure transition for a change in inputs (props or the phase itself) —
 * mirrors the former status / replay / reveal-epoch effects.
 */
export function resolvePhaseTransition(
  prev: PhaseInputs,
  next: PhaseInputs,
  yDomainTweenDuration: number
): PhaseTransition {
  let nextPhase = next.chartPhase;
  let resetLoaded = false;
  let bumpConceal = false;

  if (prev.chartStatus === next.chartStatus) {
    if (shouldReplayReveal(prev, next)) {
      nextPhase = "revealing";
      resetLoaded = true;
    }
  } else {
    const status = resolveStatusTransition(
      prev.chartStatus,
      next.chartStatus,
      next.animationDuration,
      yDomainTweenDuration
    );
    if (status) {
      nextPhase = status.phase;
      resetLoaded = true;
      bumpConceal = status.conceal;
    }
  }

  // Entering (or re-timing) the reveal starts a new reveal epoch.
  const bumpReveal =
    nextPhase === "revealing" &&
    (prev.chartPhase !== "revealing" ||
      nextPhase !== next.chartPhase ||
      prev.animationDuration !== next.animationDuration);

  return { nextPhase, resetLoaded, bumpConceal, bumpReveal };
}

/** Loading pulse exit finished: tween the grid to the ready spacing next. */
export const afterLoadingPulseComplete = (phase: ChartPhase): ChartPhase =>
  phase === "exiting" ? "gridTweenReady" : phase;

/** Ready series conceal finished: tween the grid to the loading spacing next. */
export const afterRevealConcealComplete = (phase: ChartPhase): ChartPhase =>
  phase === "exitingReady" ? "gridTweenLoading" : phase;

/** Grid tween finished: enter the next resting phase. */
export const afterYDomainTweenComplete = (phase: ChartPhase): ChartPhase => {
  if (phase === "gridTweenLoading") return "loading";
  if (phase === "gridTweenReady") return "revealing";
  return phase;
};
