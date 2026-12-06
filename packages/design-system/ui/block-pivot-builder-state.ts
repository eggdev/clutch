import {
  DEFAULT_ZONES,
  DIM_VALUES,
  EMPTY_ZONES,
  FIELD_INFO,
  ZONE_TITLE,
  allowed,
  asDimId,
  asFieldId,
  asMeasureId,
  asZoneId,
  buildPivotCsv,
  buildRows,
  columnLeaves,
  flattenAllRows,
  flattenRows,
  fmt,
  formatMeasure,
  hiddenKey,
  money,
  nudge,
  place,
  sumQuery,
  whereOf,
} from '@repo/design-system/ui/block-pivot-builder-data';
import type {
  DimId,
  FieldId,
  MeasureId,
  PivotQuery,
  ZoneId,
  Zones,
} from '@repo/design-system/ui/block-pivot-builder-data';
import {
  menuCheckboxItem,
  menuItem,
  menuLabel,
  menuSeparator,
} from '@repo/design-system/ui/menu-nodes';
import type { MenuNode } from '@repo/design-system/ui/menu-nodes';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockPivotBuilderMessage = UiSchema.TaggedEnum({
  DragMoved: { field: Schema.String, zone: Schema.String, index: Schema.Number },
  Dropped: { field: Schema.String, zone: Schema.String, index: Schema.Number },
  DragEnded: {},
  Placed: { field: Schema.String, zone: Schema.String },
  Nudged: { field: Schema.String, delta: Schema.Number },
  Removed: { field: Schema.String },
  Swapped: {},
  Cleared: {},
  Restored: {},
  Downloaded: {},
  Shaded: { on: Schema.Boolean },
  Filtered: { dim: Schema.String, value: Schema.String, on: Schema.Boolean },
  Folded: { key: Schema.String },
});

const ZoneSchema = Schema.Struct({
  filters: Schema.Array(Schema.String),
  columns: Schema.Array(Schema.String),
  rows: Schema.Array(Schema.String),
  values: Schema.Array(Schema.String),
});

export const blockPivotBuilderSpec = {
  name: 'DesignSystemBlockPivotBuilder',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    zones: ZoneSchema,
    hidden: Schema.Array(Schema.String),
    folded: Schema.Array(Schema.String),
    shade: Schema.Boolean,
    downloads: Schema.Number,
    dragField: Schema.String,
    dragZone: Schema.String,
    dragIndex: Schema.Number,
    focusField: Schema.String,
    focusSeq: Schema.Number,
    note: Schema.String,
  }),
  message: BlockPivotBuilderMessage,
} as const;

const toZones = (raw: typeof ZoneSchema.Type): Zones => ({
  filters: raw.filters.map(asFieldId).filter((x): x is FieldId => x !== undefined),
  columns: raw.columns.map(asFieldId).filter((x): x is FieldId => x !== undefined),
  rows: raw.rows.map(asFieldId).filter((x): x is FieldId => x !== undefined),
  values: raw.values.map(asFieldId).filter((x): x is FieldId => x !== undefined),
});

const definition = Component.define(blockPivotBuilderSpec);
const Message = BlockPivotBuilderMessage;

const state = {
  init: definition.init(() => ({
    zones: DEFAULT_ZONES,
    hidden: [],
    folded: [],
    shade: true,
    downloads: 0,
    dragField: '',
    dragZone: '',
    dragIndex: 0,
    focusField: '',
    focusSeq: 0,
    note: '',
  })),
  update: definition.update({
    DragMoved: ($, { field, zone, index }) =>
      $.evolve({ dragField: field, dragZone: zone, dragIndex: index }),
    DragEnded: ($) => $.evolve({ dragField: '', dragZone: '', dragIndex: 0 }),
    Dropped: ($, { field, zone, index }) => {
      const f = asFieldId(field);
      if (f === undefined) {
        return $.evolve({ dragField: '', dragZone: '', dragIndex: 0 });
      }
      const z = zone === 'pool' ? '' : asZoneId(zone);
      if (z === undefined) {
        return $.evolve({ dragField: '', dragZone: '', dragIndex: 0 });
      }
      const ok = z === '' || allowed(f, z);
      const current = toZones($.model.zones);
      const zones = ok ? place(current, f, z, index) : current;
      const where = z === '' ? 'removed' : `moved to ${ZONE_TITLE[z].toLowerCase()}`;
      return $.evolve({
        zones,
        dragField: '',
        dragZone: '',
        dragIndex: 0,
        note: ok
          ? `${FIELD_INFO[f].label} ${where}.`
          : `${FIELD_INFO[f].label} cannot go in ${ZONE_TITLE[z].toLowerCase()}.`,
      });
    },
    Placed: ($, { field, zone }) => {
      const f = asFieldId(field);
      const z = asZoneId(zone);
      if (f === undefined || z === undefined) {
        return $;
      }
      return $.evolve({
        zones: place(toZones($.model.zones), f, z, Number.MAX_SAFE_INTEGER),
        focusField: f,
        focusSeq: $.model.focusSeq + 1,
        note: `${FIELD_INFO[f].label} moved to ${ZONE_TITLE[z].toLowerCase()}.`,
      });
    },
    Nudged: ($, { field, delta }) => {
      const f = asFieldId(field);
      if (f === undefined) {
        return $;
      }
      const zones = nudge(toZones($.model.zones), f, delta);
      const zone = whereOf(zones, f);
      return $.evolve({
        zones,
        focusField: f,
        focusSeq: $.model.focusSeq + 1,
        note:
          zone === undefined
            ? ''
            : `${FIELD_INFO[f].label} is now ${zones[zone].indexOf(f) + 1} of ${zones[zone].length} in ${ZONE_TITLE[zone].toLowerCase()}.`,
      });
    },
    Removed: ($, { field }) => {
      const f = asFieldId(field);
      if (f === undefined) {
        return $;
      }
      return $.evolve({
        zones: place(toZones($.model.zones), f, '', 0),
        focusField: f,
        focusSeq: $.model.focusSeq + 1,
        note: `${FIELD_INFO[f].label} removed.`,
      });
    },
    Swapped: ($) => {
      const z = toZones($.model.zones);
      return $.evolve({
        zones: { ...z, rows: z.columns, columns: z.rows },
        folded: [],
        note: 'Rows and columns swapped.',
      });
    },
    Cleared: ($) => $.evolve({ zones: EMPTY_ZONES, folded: [], note: 'Table cleared.' }),
    Restored: ($) =>
      $.evolve({ zones: DEFAULT_ZONES, hidden: [], folded: [], note: 'Table restored.' }),
    Downloaded: ($) =>
      $.evolve({ downloads: $.model.downloads + 1, note: 'Downloaded bookings-pivot.csv.' }),
    Shaded: ($, { on }) => $.evolve({ shade: on }),
    Filtered: ($, { dim, value, on }) => {
      const d = asDimId(dim);
      if (d === undefined) {
        return $;
      }
      const key = hiddenKey(d, value);
      const rest = $.model.hidden.filter((k) => k !== key);
      return $.evolve({ hidden: on ? rest : [...rest, key] });
    },
    Folded: ($, { key }) =>
      $.evolve({
        folded: $.model.folded.includes(key)
          ? $.model.folded.filter((k) => k !== key)
          : [...$.model.folded, key],
      }),
  }),
};

type Model = typeof blockPivotBuilderSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockPivotBuilderSpec.props.Type
>;

const blockPivotBuilderStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

export function pivotMenuNodes(
  zones: Zones,
  hidden: ReadonlySet<string>,
  field: FieldId,
): ReadonlyArray<MenuNode<typeof Message.Type>> {
  const where = whereOf(zones, field);
  const info = FIELD_INFO[field];
  const nodes: Array<MenuNode<typeof Message.Type>> = [];
  const dim = asDimId(field);

  if (dim !== undefined && where === 'filters') {
    nodes.push(
      menuLabel({}, `Show ${info.label.toLowerCase()}`),
      ...DIM_VALUES[dim].map((v) =>
        menuCheckboxItem<typeof Message.Type>({
          value: `filter-${v}`,
          label: v,
          checked: !hidden.has(hiddenKey(dim, v)),
          onCheckedChange: (on: boolean) => Message.Filtered({ dim, value: v, on }),
        }),
      ),
      menuSeparator(),
    );
  }
  if (info.kind === 'dimension') {
    const allZones: ReadonlyArray<ZoneId> = ['filters', 'columns', 'rows'];
    const targets = where === undefined ? allZones : allZones.filter((z) => z !== where);
    for (const z of targets) {
      nodes.push(
        menuItem({
          value: `to-${z}`,
          label: where === undefined ? `Add to ${z}` : `Move to ${z}`,
          onSelect: () => Message.Placed({ field, zone: z }),
        }),
      );
    }
  } else if (where === undefined) {
    nodes.push(
      menuItem({
        value: 'to-values',
        label: 'Add to values',
        onSelect: () => Message.Placed({ field, zone: 'values' }),
      }),
    );
  }
  if (where !== undefined) {
    const list = zones[where];
    const at = list.indexOf(field);
    if (info.kind === 'dimension') {
      nodes.push(menuSeparator());
    }
    nodes.push(
      menuItem({
        value: 'earlier',
        label: 'Move earlier',
        disabled: at === 0,
        onSelect: () => Message.Nudged({ field, delta: -1 }),
      }),
      menuItem({
        value: 'later',
        label: 'Move later',
        disabled: at === list.length - 1,
        onSelect: () => Message.Nudged({ field, delta: 1 }),
      }),
      menuSeparator(),
      menuItem({
        value: 'remove',
        label: 'Remove',
        onSelect: () => Message.Removed({ field }),
      }),
    );
  }
  return nodes;
}

/** Derived view model for `BlockPivotBuilder`, shared by web and native. */
export function blockPivotBuilderView(model: Model) {
  const zones = toZones(model.zones);
  const hidden = new Set(model.hidden);
  const folded = new Set(model.folded);
  const rowDims = zones.rows.map(asDimId).filter((d): d is DimId => d !== undefined);
  const colDims = zones.columns.map(asDimId).filter((d): d is DimId => d !== undefined);
  const filterDims = zones.filters.map(asDimId).filter((d): d is DimId => d !== undefined);
  const values = zones.values.map(asMeasureId).filter((m): m is MeasureId => m !== undefined);
  const query: PivotQuery = { rowDims, colDims, filterDims, hidden };

  const rowTree = buildRows(rowDims);
  const visibleRows = flattenRows(rowTree, folded);
  const leaves = columnLeaves(colDims);
  const hasColumns = colDims.length > 0;
  const measureCount = values.length;
  const headerLevels = Math.max(colDims.length, 1);

  const cell = (m: MeasureId, rowPath: ReadonlyArray<string>, colPath: ReadonlyArray<string>) =>
    sumQuery(query, m, rowPath, colPath);

  const peak: Partial<Record<MeasureId, number>> = {};
  if (model.shade && hasColumns) {
    for (const m of values) {
      let best = 0;
      for (const node of flattenAllRows(rowTree)) {
        if (node.leaf) {
          for (const col of leaves) {
            best = Math.max(best, cell(m, node.path, col));
          }
        }
      }
      peak[m] = best;
    }
  }

  const grand = values.map((m) => cell(m, [], []));
  const summaryParts = values.map((m, i) =>
    m === 'revenue' ? `${money(grand[i] ?? 0)} in revenue` : `${fmt(grand[i] ?? 0)} bookings`,
  );
  const summary =
    values.length === 0
      ? 'Add a figure to Values to see totals.'
      : `${summaryParts.join(' and ')} in total.`;

  const rowHeadingText =
    rowDims.length === 0 ? 'All records' : rowDims.map((d) => FIELD_INFO[d].label).join(', then ');

  const caption =
    values.length === 0
      ? 'Empty pivot table.'
      : `${values.map((m) => FIELD_INFO[m].label).join(' and ')}${rowDims.length === 0 ? '' : ` by ${rowDims.map((d) => FIELD_INFO[d].label.toLowerCase()).join(', then ')}`}${colDims.length === 0 ? '' : `, with a column for each ${colDims.map((d) => FIELD_INFO[d].label.toLowerCase()).join(' and ')}`}. Grand total: ${summaryParts.join(' and ')}.`;

  const csv = buildPivotCsv(rowHeadingText, hasColumns, leaves, values, rowTree, cell, grand);

  const selectedOf = (dim: DimId) => DIM_VALUES[dim].filter((v) => !hidden.has(hiddenKey(dim, v)));

  const shadeRatio = (m: MeasureId, n: number): number => {
    const top = peak[m];
    if (top === undefined || top <= 0) {
      return 0;
    }
    const t = n / top;
    return Math.round(8 + 34 * t * t);
  };

  return {
    zones,
    hidden,
    folded,
    rowDims,
    colDims,
    values,
    rowTree,
    visibleRows,
    leaves,
    hasColumns,
    measureCount,
    headerLevels,
    summary,
    rowHeadingText,
    caption,
    csv,
    cell,
    selectedOf,
    shadeRatio,
    formatMeasure,
  };
}

type BlockPivotBuilderStateUpdate = Component.Update<
  typeof blockPivotBuilderSpec.model.Type,
  typeof blockPivotBuilderSpec.message.Type,
  never,
  typeof blockPivotBuilderSpec.props.Type
>;

export const blockPivotBuilderState = {
  ...blockPivotBuilderStateRaw,
  update: ($: BlockPivotBuilderStateUpdate, message: typeof blockPivotBuilderSpec.message.Type) =>
    blockPivotBuilderStateRaw.update($, message),
};
