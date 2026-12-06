import type { Hue } from '@repo/design-system/ui/block-colors';

export type ExplodedStep = {
  readonly label: string;
  readonly at: number;
  readonly text: string;
};

export const EXPLODED_STEPS: ReadonlyArray<ExplodedStep> = [
  { label: 'Screen', at: 0, text: 'The takings screen a clinic owner opens each morning.' },
  { label: 'Tilt', at: 0.2, text: 'The screen tips back so its depth shows.' },
  { label: 'Spread', at: 0.36, text: 'Five layers pull apart, each with its own job.' },
  {
    label: 'Takings',
    at: 0.47,
    text: 'The total sits above the surface, with its week and month switch.',
  },
  { label: 'Chart', at: 0.57, text: 'The chart gives each day a bar, so a slow day stands out.' },
  {
    label: 'Payments',
    at: 0.67,
    text: 'Recent payments and the live notice sit nearest the eye.',
  },
  { label: 'Together', at: 1, text: 'The layers close and the screen stands up again.' },
];

export type ExplodedLayer = {
  readonly name: string;
  readonly blurb: string;
  readonly at: number;
};

export const EXPLODED_LAYERS: ReadonlyArray<ExplodedLayer> = [
  {
    name: 'Surface',
    blurb: "The background, the status bar and the clinic's name.",
    at: 0.41,
  },
  {
    name: 'Weekly takings',
    blurb: "This week's takings, $4,820, with a switch between week and month.",
    at: 0.47,
  },
  {
    name: 'Day by day',
    blurb: "A bar chart of each day's takings, highest on Monday.",
    at: 0.57,
  },
  {
    name: 'Recent payments',
    blurb: 'The last three card payments with the patient and the visit.',
    at: 0.67,
  },
  { name: 'Live notice', blurb: 'A notice that a deposit just arrived.', at: 0.735 },
];

export const EXPLODED_DAYS: ReadonlyArray<{ readonly day: string; readonly value: number }> = [
  { day: 'M', value: 80 },
  { day: 'T', value: 73.04347826086956 },
  { day: 'W', value: 53.04347826086956 },
  { day: 'T', value: 67.82608695652173 },
  { day: 'F', value: 60.86956521739131 },
  { day: 'S', value: 48.69565217391305 },
  { day: 'S', value: 35.65217391304348 },
];

export const EXPLODED_PAYMENTS: ReadonlyArray<{
  readonly who: string;
  readonly what: string;
  readonly amount: string;
}> = [
  { who: 'M. Hale', what: 'Physio follow-up', amount: '$45' },
  { who: 'R. Osei', what: 'First consult', amount: '$70' },
  { who: 'J. Lund', what: 'Sports massage', amount: '$55' },
];

export const EXPLODED_BAR_HUES: ReadonlyArray<Hue> = [
  'sky',
  'emerald',
  'violet',
  'amber',
  'pink',
  'orange',
  'indigo',
];

export const explodedClamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

const explodedSmoothstep = (edge0: number, edge1: number, x: number) => {
  const t = explodedClamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

const TILT = 52;
const TURN = -32;
const SHRINK = 0.12;
const SPREAD = 5;
const RAISE = 1.2;
const DIM = 0.4;

const LABEL_FROM = [0.33, 0.356, 0.381, 0.404, 0.431];
const LABEL_SPAN = 0.058;
const FOCUS_EDGES = [0.44, 0.547, 0.65, 0.708, 0.762];

export function explodedSceneAt(p: number) {
  const away = 1 - explodedSmoothstep(0.85, 0.99, p);
  const tilt = explodedSmoothstep(0.08, 0.25, p) * away;
  const spread = explodedSmoothstep(0.205, 0.37, p) * (1 - explodedSmoothstep(0.79, 0.93, p));
  const firstEdge = FOCUS_EDGES[0] ?? 0.44;
  const lastEdge = FOCUS_EDGES[4] ?? 0.762;
  const focus =
    p < firstEdge || p >= lastEdge
      ? -1
      : FOCUS_EDGES.findIndex((_, i) => i < 4 && p < (FOCUS_EDGES[i + 1] ?? 1)) + 1;
  const fade = 1 - explodedSmoothstep(0.768, 0.82, p);
  let bestStep = 0;
  let bestDist = Math.abs((EXPLODED_STEPS[0]?.at ?? 0) - p);
  for (let i = 1; i < EXPLODED_STEPS.length; i++) {
    const dist = Math.abs((EXPLODED_STEPS[i]?.at ?? 0) - p);
    if (dist < bestDist) {
      bestDist = dist;
      bestStep = i;
    }
  }
  return {
    tilt: TILT * tilt,
    turn: TURN * tilt,
    size: 1 - SHRINK * tilt,
    lift: EXPLODED_LAYERS.map((_, i) => i * SPREAD * spread + (i === focus ? RAISE : 0)),
    shade: EXPLODED_LAYERS.map((_, i) => (focus < 0 || i === 0 || i === focus ? 1 : DIM)),
    label: EXPLODED_LAYERS.map((_, i) => {
      const from = LABEL_FROM[i] ?? 0;
      return explodedSmoothstep(from, from + LABEL_SPAN, p) * fade;
    }),
    focus,
    step: bestStep,
  };
}
