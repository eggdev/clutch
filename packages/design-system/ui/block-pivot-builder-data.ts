export type DimId = 'clinic' | 'visit' | 'channel' | 'month';
export type MeasureId = 'bookings' | 'revenue';
export type FieldId = DimId | MeasureId;
export type ZoneId = 'filters' | 'columns' | 'rows' | 'values';

export type FieldInfo = {
  readonly label: string;
  readonly kind: 'dimension' | 'measure';
};

export const FIELD_INFO: Readonly<Record<FieldId, FieldInfo>> = {
  clinic: { label: 'Clinic', kind: 'dimension' },
  visit: { label: 'Visit type', kind: 'dimension' },
  channel: { label: 'Channel', kind: 'dimension' },
  month: { label: 'Month', kind: 'dimension' },
  bookings: { label: 'Bookings', kind: 'measure' },
  revenue: { label: 'Revenue', kind: 'measure' },
};

export const DIMENSIONS: ReadonlyArray<DimId> = ['clinic', 'visit', 'channel', 'month'];
export const MEASURES: ReadonlyArray<MeasureId> = ['bookings', 'revenue'];
export const ZONE_IDS: ReadonlyArray<ZoneId> = ['filters', 'columns', 'rows', 'values'];
export const ZONE_TITLE: Readonly<Record<ZoneId, string>> = {
  filters: 'Filters',
  columns: 'Columns',
  rows: 'Rows',
  values: 'Values',
};

export const DIM_VALUES: Readonly<Record<DimId, ReadonlyArray<string>>> = {
  clinic: ['Harbour Street', 'Mill Lane', 'Northgate', 'Orchard Road', 'The Quay'],
  visit: ['First visit', 'Follow-up', 'Treatment'],
  channel: ['Booking page', 'Phone', 'Front desk'],
  month: ['Aug', 'Sep', 'Oct'],
};

const TABLE: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>> = [
  [
    [125, 152, 167],
    [235, 226, 266],
    [92, 109, 117],
  ],
  [
    [97, 122, 149],
    [190, 200, 248],
    [71, 85, 98],
  ],
  [
    [89, 111, 123],
    [168, 174, 182],
    [63, 79, 82],
  ],
  [
    [77, 84, 92],
    [123, 137, 173],
    [57, 63, 70],
  ],
  [
    [64, 66, 74],
    [113, 103, 138],
    [42, 49, 53],
  ],
];

type Booking = {
  readonly clinic: string;
  readonly visit: string;
  readonly channel: string;
  readonly month: string;
  readonly bookings: number;
  readonly revenue: number;
};

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = Math.trunc(a);
    a = Math.trunc(a + 0x6d_2b_79_f5);
    const t0 = Math.imul(a ^ (a >>> 15), 1 | a);
    const t1 = (t0 + Math.imul(t0 ^ (t0 >>> 7), 61 | t0)) ^ t0;
    return ((t1 ^ (t1 >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const PRICE = [88, 61, 134] as const;
const CLINIC_FACTOR = [1.04, 0.98, 1, 0.95, 1.08] as const;

const RECORDS: ReadonlyArray<Booking> = (() => {
  const out: Array<Booking> = [];
  const roll = mulberry32(5398);
  for (const [c, visits] of TABLE.entries()) {
    for (const [v, months] of visits.entries()) {
      for (const [m, n] of months.entries()) {
        const booking = Math.round(n * (0.5 + roll() * 0.12));
        const phone = Math.round((n - booking) * (0.55 + roll() * 0.16));
        const split = [booking, phone, n - booking - phone];
        const unit = (PRICE[v] ?? 88) * (CLINIC_FACTOR[c] ?? 1) * (0.96 + roll() * 0.08);
        for (const [k, count] of split.entries()) {
          out.push({
            clinic: DIM_VALUES.clinic[c] ?? '',
            visit: DIM_VALUES.visit[v] ?? '',
            channel: DIM_VALUES.channel[k] ?? '',
            month: DIM_VALUES.month[m] ?? '',
            bookings: count,
            revenue: Math.round(count * unit),
          });
        }
      }
    }
  }
  return out;
})();

export const clamp = (n: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, n));

export const fmt = (n: number): string => n.toLocaleString('en-US');
export const money = (n: number): string => `$${fmt(n)}`;
export const formatMeasure = (measure: FieldId, n: number): string =>
  measure === 'revenue' ? money(n) : fmt(n);

export const asDimId = (value: string): DimId | undefined => DIMENSIONS.find((d) => d === value);

export const asMeasureId = (value: string): MeasureId | undefined =>
  MEASURES.find((m) => m === value);

export const asFieldId = (value: string): FieldId | undefined =>
  asDimId(value) ?? asMeasureId(value);

export const asZoneId = (value: string): ZoneId | undefined => ZONE_IDS.find((z) => z === value);

export type Zones = {
  readonly filters: ReadonlyArray<FieldId>;
  readonly columns: ReadonlyArray<FieldId>;
  readonly rows: ReadonlyArray<FieldId>;
  readonly values: ReadonlyArray<FieldId>;
};

export const DEFAULT_ZONES: Zones = {
  filters: ['channel'],
  columns: ['month'],
  rows: ['clinic', 'visit'],
  values: ['bookings'],
};

export const EMPTY_ZONES: Zones = { filters: [], columns: [], rows: [], values: [] };

export const whereOf = (zones: Zones, field: FieldId): ZoneId | undefined =>
  ZONE_IDS.find((z) => zones[z].includes(field));

export const allowed = (field: FieldId, zone: ZoneId): boolean =>
  FIELD_INFO[field].kind === 'measure' ? zone === 'values' : zone !== 'values';

export function place(zones: Zones, field: FieldId, zone: ZoneId | '', index: number): Zones {
  const without: Zones = {
    filters: zones.filters.filter((f) => f !== field),
    columns: zones.columns.filter((f) => f !== field),
    rows: zones.rows.filter((f) => f !== field),
    values: zones.values.filter((f) => f !== field),
  };
  if (zone === '' || !allowed(field, zone)) {
    return without;
  }
  const list = [...without[zone]];
  list.splice(clamp(index, 0, list.length), 0, field);
  return { ...without, [zone]: list };
}

export function nudge(zones: Zones, field: FieldId, delta: number): Zones {
  const zone = whereOf(zones, field);
  if (zone === undefined) {
    return zones;
  }
  const at = zones[zone].indexOf(field);
  const to = clamp(at + delta, 0, zones[zone].length - 1);
  return to === at ? zones : place(zones, field, zone, to);
}

export const hiddenKey = (dim: DimId, value: string): string => `${dim}:${value}`;

export type RowNode = {
  readonly key: string;
  readonly label: string;
  readonly depth: number;
  readonly leaf: boolean;
  readonly path: ReadonlyArray<string>;
  readonly children: ReadonlyArray<RowNode>;
};

export function buildRows(dims: ReadonlyArray<DimId>): ReadonlyArray<RowNode> {
  const level = (depth: number, path: ReadonlyArray<string>): ReadonlyArray<RowNode> => {
    const dim = dims[depth];
    if (dim === undefined) {
      return [];
    }
    return DIM_VALUES[dim].map((value) => {
      const p = [...path, value];
      const leaf = depth === dims.length - 1;
      return {
        key: p.join('/'),
        label: value,
        depth,
        leaf,
        path: p,
        children: leaf ? [] : level(depth + 1, p),
      };
    });
  };
  return dims.length === 0 ? [] : level(0, []);
}

export function columnLeaves(dims: ReadonlyArray<DimId>): ReadonlyArray<ReadonlyArray<string>> {
  let paths: ReadonlyArray<ReadonlyArray<string>> = [[]];
  for (const dim of dims) {
    paths = paths.flatMap((p) => DIM_VALUES[dim].map((v) => [...p, v]));
  }
  return paths;
}

export type PivotQuery = {
  readonly rowDims: ReadonlyArray<DimId>;
  readonly colDims: ReadonlyArray<DimId>;
  readonly filterDims: ReadonlyArray<DimId>;
  readonly hidden: ReadonlySet<string>;
};

export function sumQuery(
  q: PivotQuery,
  measure: MeasureId,
  rowPath: ReadonlyArray<string>,
  colPath: ReadonlyArray<string>,
): number {
  let total = 0;
  for (const r of RECORDS) {
    let ok = true;
    for (let i = 0; ok && i < rowPath.length; i++) {
      const dim = q.rowDims[i];
      if (dim === undefined || r[dim] !== rowPath[i]) {
        ok = false;
      }
    }
    for (let i = 0; ok && i < colPath.length; i++) {
      const dim = q.colDims[i];
      if (dim === undefined || r[dim] !== colPath[i]) {
        ok = false;
      }
    }
    for (const d of q.filterDims) {
      if (ok && q.hidden.has(hiddenKey(d, r[d]))) {
        ok = false;
      }
    }
    if (ok) {
      total += r[measure];
    }
  }
  return total;
}

export function flattenRows(
  nodes: ReadonlyArray<RowNode>,
  folded: ReadonlySet<string>,
): ReadonlyArray<RowNode> {
  return nodes.flatMap((n) => [
    n,
    ...(n.leaf || folded.has(n.key) ? [] : flattenRows(n.children, folded)),
  ]);
}

export function flattenAllRows(nodes: ReadonlyArray<RowNode>): ReadonlyArray<RowNode> {
  return nodes.flatMap((n) => [n, ...flattenAllRows(n.children)]);
}

const csvCell = (s: string): string => (/[",\n]/u.test(s) ? `"${s.replaceAll('"', '""')}"` : s);

export function buildPivotCsv(
  rowHeadingText: string,
  hasColumns: boolean,
  leaves: ReadonlyArray<ReadonlyArray<string>>,
  values: ReadonlyArray<MeasureId>,
  rowTree: ReadonlyArray<RowNode>,
  cell: (m: MeasureId, rowPath: ReadonlyArray<string>, colPath: ReadonlyArray<string>) => number,
  grand: ReadonlyArray<number>,
): string {
  const activeLeaves = hasColumns ? leaves : [];
  const header = [
    rowHeadingText,
    ...activeLeaves.flatMap((c) =>
      values.map((m) => `${c.join(' ')} ${FIELD_INFO[m].label}`.trim()),
    ),
    ...values.map((m) => `Total ${FIELD_INFO[m].label}`),
  ];
  const lines = flattenAllRows(rowTree).map((n) => [
    n.leaf ? n.label : `${n.label} subtotal`,
    ...activeLeaves.flatMap((c) => values.map((m) => String(cell(m, n.path, c)))),
    ...values.map((m) => String(cell(m, n.path, []))),
  ]);
  const total = [
    'Grand total',
    ...activeLeaves.flatMap((c) => values.map((m) => String(cell(m, [], c)))),
    ...grand.map(String),
  ];
  return [header, ...lines, total].map((l) => l.map(csvCell).join(',')).join('\n');
}
