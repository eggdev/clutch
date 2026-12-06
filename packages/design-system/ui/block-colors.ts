/**
 * The data colors of the blocks: a person's tint, a kind of event, a risk or a
 * status. The theme has no token for them, so they are written out here and
 * both hosts take them as inline colors. Native reads each as a hex.
 */
export const hues = [
  'amber',
  'sky',
  'emerald',
  'violet',
  'rose',
  'orange',
  'indigo',
  'pink',
  'green',
] as const;
export type Hue = (typeof hues)[number];

/** A hue at its fill strength (500) and its ink strength (300). */
export const hueColors: Readonly<Record<Hue, { readonly fill: string; readonly ink: string }>> = {
  amber: { fill: 'oklch(76.9% 0.188 70.08)', ink: 'oklch(87.9% 0.169 91.605)' },
  sky: { fill: 'oklch(68.5% 0.169 237.323)', ink: 'oklch(82.8% 0.111 230.318)' },
  emerald: { fill: 'oklch(69.6% 0.17 162.48)', ink: 'oklch(84.5% 0.143 164.978)' },
  violet: { fill: 'oklch(60.6% 0.25 292.717)', ink: 'oklch(81.1% 0.111 293.571)' },
  rose: { fill: 'oklch(64.5% 0.246 16.439)', ink: 'oklch(81% 0.117 11.638)' },
  orange: { fill: 'oklch(70.5% 0.213 47.604)', ink: 'oklch(83.7% 0.128 66.29)' },
  indigo: { fill: 'oklch(58.5% 0.233 277.117)', ink: 'oklch(78.5% 0.115 274.713)' },
  pink: { fill: 'oklch(65.6% 0.241 354.308)', ink: 'oklch(82.3% 0.12 346.018)' },
  green: { fill: 'oklch(72.3% 0.219 149.579)', ink: 'oklch(87.1% 0.15 154.449)' },
};

/** The same color at a share of full strength over whatever is behind it. */
export function withAlpha(color: string, alpha: number): string {
  return color.replace(/\)$/u, ` / ${alpha})`);
}

/** How a reading stands: fine, worth a look or at risk. */
export type Status = 'good' | 'watch' | 'risk';

export const statusLabel: Readonly<Record<Status, string>> = {
  good: 'Good',
  watch: 'Watch',
  risk: 'At risk',
};

/** The dot beside a status label. */
export const statusDot: Readonly<Record<Status, string>> = {
  good: 'oklch(0.8 0.13 152)',
  watch: 'oklch(0.85 0.15 88)',
  risk: 'oklch(0.8 0.12 45)',
};
