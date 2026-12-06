export const REPLAY_BLUE = 'oklch(0.707 0.165 254.6)';
export const REPLAY_ORANGE = 'oklch(0.78 0.15 55)';
const REPLAY_STEPS = 144;
export const REPLAY_LAST = REPLAY_STEPS - 1;

export type ReplayMoment = {
  readonly step: number;
  readonly title: string;
  readonly text: string;
};

export const REPLAY_MOMENTS: ReadonlyArray<ReplayMoment> = [
  {
    step: 43,
    title: 'Reminder texts sent',
    text: "Patients opened tomorrow's reminders and rebooked at once.",
  },
  {
    step: 72,
    title: 'Lunch lull',
    text: 'Front desks paused and fewer people booked by phone link.',
  },
  {
    step: 109,
    title: 'Evening rush',
    text: 'After work, bookings ran well above a usual evening.',
  },
  {
    step: 124,
    title: 'Payment step slowed',
    text: 'Card checks took longer for 20 minutes, and people left.',
  },
];

export const REPLAY_SPEEDS = [
  { value: '1', label: '1x' },
  { value: '2', label: '2x' },
  { value: '4', label: '4x' },
] as const;

export function hhmm(step: number): string {
  const m = step * 10;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d_2b_79_f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const g = (x: number, c: number, s: number) => Math.exp(-((x - c) ** 2) / (2 * s * s));

export const REPLAY_TYPICAL: ReadonlyArray<number> = Array.from(
  { length: REPLAY_STEPS },
  (_, i) => {
    const t = i / 6;
    return Math.round(14 + 172 * g(t, 9.6, 1.75) + 118 * g(t, 13.4, 1.5) + 140 * g(t, 18.7, 1.45));
  },
);

export const REPLAY_TODAY: ReadonlyArray<number> = (() => {
  const rand = rng(2024);
  const out = REPLAY_TYPICAL.map((base, i) => {
    const noise = (rand() - 0.5) * 2;
    let v = base * (1 + 0.07 * noise);
    v += 290 * g(i, 43, i < 43 ? 1.8 : 3.6);
    v *= 1 - 0.5 * g(i, 72, 4);
    v += 165 * g(i, 109, 5);
    v *= 1 - 0.93 * g(i, 125, 1.4);
    return Math.max(3, Math.round(v));
  });
  out[0] = 19;
  out[43] = 372;
  out[123] = 34;
  out[124] = 6;
  out[125] = 5;
  out[126] = 9;
  return out;
})();

const REPLAY_YMAX = Math.max(...REPLAY_TODAY) * 1.03;
export const REPLAY_MOMENT_AT = new Map(REPLAY_MOMENTS.map((m, i) => [m.step, i]));

export const px = (i: number) => (i / REPLAY_LAST) * 100;
export const py = (v: number) => 100 - (v / REPLAY_YMAX) * 100;

const clampY = (v: number) => Math.min(100, Math.max(0, v)).toFixed(3);

export function smoothSpline(pts: ReadonlyArray<readonly [number, number]>): string {
  if (pts.length === 0) {
    return '';
  }
  const first = pts[0];
  if (first === undefined) {
    return '';
  }
  if (pts.length === 1) {
    return `M ${first[0]} ${first[1]}`;
  }
  let d = `M ${first[0].toFixed(3)} ${first[1].toFixed(3)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)] ?? first;
    const p1 = pts[i] ?? first;
    const p2 = pts[i + 1] ?? p1;
    const p3 = pts[Math.min(pts.length - 1, i + 2)] ?? p2;
    const t = 1 / 6;
    d += ` C ${(p1[0] + (p2[0] - p0[0]) * t).toFixed(3)} ${clampY(p1[1] + (p2[1] - p0[1]) * t)} ${(p2[0] - (p3[0] - p1[0]) * t).toFixed(3)} ${clampY(p2[1] - (p3[1] - p1[1]) * t)} ${p2[0].toFixed(3)} ${p2[1].toFixed(3)}`;
  }
  return d;
}

export const REPLAY_TYPICAL_PATH = smoothSpline(
  REPLAY_TYPICAL.map((v, i) => [px(i), py(v)] as const),
);

const intFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export const fmtReplayInt = (n: number) =>
  `${n < 0 ? '−' : ''}${intFmt.format(Math.abs(Math.round(n)))}`;
export const fmtReplaySignedPct = (n: number) => `${n < 0 ? '−' : '+'}${Math.abs(n).toFixed(1)}%`;
