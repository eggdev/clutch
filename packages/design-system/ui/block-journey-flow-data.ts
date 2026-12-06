import { hueColors } from '@repo/design-system/ui/block-colors';

export type ChannelId = 'search' | 'ads' | 'referral';
export const channelIds: ReadonlyArray<ChannelId> = ['search', 'ads', 'referral'];

export type JourneyChannel = {
  readonly id: ChannelId;
  readonly name: string;
  readonly steps: readonly [number, number, number, number, number];
  readonly node: string;
  readonly text: string;
};

export const channels: Readonly<Record<ChannelId, JourneyChannel>> = {
  search: {
    id: 'search',
    name: 'Search',
    steps: [4200, 2800, 2200, 1900, 1722],
    node: 'oklch(0.66 0.19 245)',
    text: 'oklch(0.8 0.1 245)',
  },
  ads: {
    id: 'ads',
    name: 'Ads',
    steps: [2600, 1356, 960, 800, 624],
    node: 'oklch(0.56 0.2 285)',
    text: 'oklch(0.78 0.12 290)',
  },
  referral: {
    id: 'referral',
    name: 'Referral',
    steps: [1200, 920, 806, 798, 684],
    node: 'oklch(0.67 0.22 350)',
    text: 'oklch(0.8 0.13 350)',
  },
};

export const stepNames = [
  'Visited',
  'Picked a time',
  'Gave details',
  'Confirmed',
  'Attended',
] as const;
export const dropNames = [
  'No time picked',
  'No details',
  'Not confirmed',
  'Did not attend',
] as const;
const dropPlaces = ['picking a time', 'the details form', 'confirming', 'attending'] as const;
const stepIds = ['visited', 'picked', 'details', 'confirmed', 'attended'] as const;
const dropIds = ['nopick', 'nodetails', 'noconfirm', 'noattend'] as const;
const stepVerbs = ['visited', 'picked a time', 'gave details', 'confirmed', 'attended'] as const;

export const totals: readonly [number, number, number, number, number] = [
  channelIds.reduce((a, c) => a + channels[c].steps[0], 0),
  channelIds.reduce((a, c) => a + channels[c].steps[1], 0),
  channelIds.reduce((a, c) => a + channels[c].steps[2], 0),
  channelIds.reduce((a, c) => a + channels[c].steps[3], 0),
  channelIds.reduce((a, c) => a + channels[c].steps[4], 0),
];

export const STEP_GREEN = 'oklch(0.74 0.2 152)';
export const STEP_TEXT = 'oklch(0.84 0.14 150)';
export const DROP_ORANGE = hueColors.orange.fill;
export const DROP_TEXT = hueColors.orange.ink;
export const MINUS = '\u2212';

export const fmt = (n: number) => n.toLocaleString('en-US');
export const percent = (n: number, of: number) => ((n / of) * 100).toFixed(1);
export const dropPercent = (kept: number, of: number) =>
  (100 - Number(percent(kept, of))).toFixed(1);

const SCALE = 0.00775;
export const NODE_W = 2.4;
const COLUMN = 19.52;
const colX = (k: number) => COLUMN * (k + 1);
const stepTop = (k: number) => 19 - 4.75 * k;
const GAP = 12;

export type JourneyNode = {
  readonly hit: string;
  readonly x: number;
  readonly top: number;
  readonly height: number;
};

const sourceTop: Readonly<Record<ChannelId, number>> = (() => {
  const searchTop = 19;
  const adsTop = searchTop + channels.search.steps[0] * SCALE + 5;
  const referralTop = adsTop + channels.ads.steps[0] * SCALE + 5;
  return { search: searchTop, ads: adsTop, referral: referralTop };
})();

export const sourceNodes: ReadonlyArray<JourneyNode> = channelIds.map((c) => ({
  hit: `c:${c}`,
  x: 0,
  top: sourceTop[c],
  height: channels[c].steps[0] * SCALE,
}));

export const stepNodes: ReadonlyArray<JourneyNode> = stepIds.map((id, k) => ({
  hit: `n:${id}`,
  x: colX(k),
  top: stepTop(k),
  height: (totals[k] ?? 0) * SCALE,
}));

export const dropNodes: ReadonlyArray<JourneyNode> = dropIds.map((id, k) => ({
  hit: `n:${id}`,
  x: colX(k + 1),
  top: stepTop(k + 1) + (totals[k + 1] ?? 0) * SCALE + GAP,
  height: ((totals[k] ?? 0) - (totals[k + 1] ?? 0)) * SCALE,
}));

export type JourneyLink = {
  readonly hit: string;
  readonly from: string;
  readonly to: string;
  readonly color: string;
  readonly x0: number;
  readonly x1: number;
  readonly a: number;
  readonly b: number;
  readonly thickness: number;
  readonly counts: ReadonlyArray<number>;
};

export const links: ReadonlyArray<JourneyLink> = (() => {
  const out: Array<JourneyLink> = [];
  let offset = 0;
  for (const c of channelIds) {
    const n = channels[c].steps[0];
    out.push({
      hit: `c:${c}`,
      from: `c:${c}`,
      to: 'n:visited',
      color: channels[c].node,
      x0: NODE_W,
      x1: colX(0),
      a: sourceTop[c],
      b: stepTop(0) + offset * SCALE,
      thickness: n * SCALE,
      counts: channelIds.map((k) => (k === c ? n : 0)),
    });
    offset += n;
  }
  for (let k = 0; k < 4; k++) {
    const kept = totals[k + 1] ?? 0;
    const lost = (totals[k] ?? 0) - kept;
    const dropNode = dropNodes[k];
    out.push(
      {
        hit: `l:${stepIds[k + 1]}`,
        from: `n:${stepIds[k]}`,
        to: `n:${stepIds[k + 1]}`,
        color: STEP_GREEN,
        x0: colX(k) + NODE_W,
        x1: colX(k + 1),
        a: stepTop(k),
        b: stepTop(k + 1),
        thickness: kept * SCALE,
        counts: channelIds.map((c) => channels[c].steps[k + 1] ?? 0),
      },
      {
        hit: `l:${dropIds[k]}`,
        from: `n:${stepIds[k]}`,
        to: `n:${dropIds[k]}`,
        color: DROP_ORANGE,
        x0: colX(k) + NODE_W,
        x1: colX(k + 1),
        a: stepTop(k) + kept * SCALE,
        b: dropNode === undefined ? 0 : dropNode.top,
        thickness: lost * SCALE,
        counts: channelIds.map(
          (c) => (channels[c].steps[k] ?? 0) - (channels[c].steps[k + 1] ?? 0),
        ),
      },
    );
  }
  return out;
})();

const band = (x0: number, x1: number, a0: number, a1: number, b0: number, b1: number) => {
  const xm = (x0 + x1) / 2;
  return `M${x0} ${a0}C${xm} ${a0} ${xm} ${b0} ${x1} ${b0}L${x1} ${b1}C${xm} ${b1} ${xm} ${a1} ${x0} ${a1}Z`;
};

export const linkPath = (l: JourneyLink) =>
  band(l.x0, l.x1, l.a, l.a + l.thickness, l.b, l.b + l.thickness);

export const subPath = (l: JourneyLink, channel: ChannelId) => {
  const index = channelIds.indexOf(channel);
  const before = l.counts.slice(0, index).reduce((x, y) => x + y, 0) * SCALE;
  const t = (l.counts[index] ?? 0) * SCALE;
  return t <= 0
    ? ''
    : band(l.x0, l.x1, l.a + before, l.a + before + t, l.b + before, l.b + before + t);
};

export const journeyOptions: ReadonlyArray<string> = [
  ...channelIds.map((c) => `c:${c}`),
  ...stepIds.flatMap((id, k) => [`n:${id}`, ...(k < 4 ? [`n:${dropIds[k]}`] : [])]),
];

export const findChannelId = (id: string): ChannelId | undefined =>
  channelIds.find((c) => c === id);

const dropSentence = (k: number) => {
  const cur = totals[k] ?? 0;
  const next = totals[k + 1] ?? 0;
  const lost = cur - next;
  const share = `${dropPercent(next, cur)}% of the ${fmt(cur)} who ${stepVerbs[k] ?? ''}`;
  const leads = [
    'Left before picking a time',
    'Left at the details form',
    'Did not confirm',
    'Did not attend',
  ];
  const lead = leads[k] ?? '';
  return `${lead}: ${fmt(lost)} people, ${share}.`;
};

export const optionLabel = (hit: string): string => {
  if (hit.startsWith('c:')) {
    const ch = findChannelId(hit.slice(2));
    if (ch !== undefined) {
      const c = channels[ch];
      return `${c.name}: ${fmt(c.steps[0])} visitors, ${percent(c.steps[0], totals[0])}% of all visitors. ${fmt(c.steps[4])} attended.`;
    }
  }
  let step = -1;
  for (const [idx, s] of stepIds.entries()) {
    if (s === hit.slice(2)) {
      step = idx;
      break;
    }
  }
  if (step === 0) {
    return `Visited: ${fmt(totals[0])} people from all channels.`;
  }
  if (step > 0) {
    const count = totals[step] ?? 0;
    return `${stepNames[step]}: ${fmt(count)} people, ${percent(count, totals[0])}% of all visitors.`;
  }
  let drop = -1;
  for (const [idx, d] of dropIds.entries()) {
    if (d === hit.slice(2)) {
      drop = idx;
      break;
    }
  }
  return drop === -1 ? '' : dropSentence(drop);
};

const biggestDrop = (steps: ReadonlyArray<number>) => {
  let at = 0;
  for (let k = 1; k < 4; k++) {
    if ((steps[k] ?? 0) - (steps[k + 1] ?? 0) > (steps[at] ?? 0) - (steps[at + 1] ?? 0)) {
      at = k;
    }
  }
  return dropPlaces[at] ?? '';
};

export const journeyCaption = (trace: string): string => {
  if (trace === '') {
    return `The biggest drop is at ${biggestDrop(totals)}.`;
  }
  if (trace.startsWith('c:')) {
    const ch = findChannelId(trace.slice(2));
    if (ch !== undefined) {
      const c = channels[ch];
      return `${c.name}: ${fmt(c.steps[0])} visited, ${fmt(c.steps[4])} attended, ${percent(c.steps[4], c.steps[0])}%. The biggest drop is at ${biggestDrop(c.steps)}.`;
    }
  }
  if (trace.startsWith('l:')) {
    const id = trace.slice(2);
    let k = -1;
    for (const [idx, d] of dropIds.entries()) {
      if (d === id) {
        k = idx;
        break;
      }
    }
    if (k !== -1) {
      return dropSentence(k);
    }
    let s = -1;
    for (const [idx, st] of stepIds.entries()) {
      if (st === id) {
        s = idx;
        break;
      }
    }
    if (s > 0) {
      const cur = totals[s] ?? 0;
      const prev = totals[s - 1] ?? 1;
      return `${fmt(cur)} of the ${fmt(prev)} who ${stepVerbs[s - 1] ?? ''} went on to ${(stepNames[s] ?? '').toLowerCase()}, ${percent(cur, prev)}%.`;
    }
  }
  return optionLabel(trace);
};
