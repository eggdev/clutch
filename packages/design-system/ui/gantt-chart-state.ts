import {
  atMinutes,
  clampColor,
  dayStart,
  monthStart,
  shiftDays,
  shiftMonths,
  text,
  weekStart,
} from '@repo/design-system/ui/event-calendar-state';
import type { GanttChartOptions, GanttScale } from '@repo/design-system/ui/gantt-chart-options';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

/** Points or pixels of one row, and of each of the two heading rows. */
export const ROW_HEIGHT = 40;
export const HEAD_HEIGHT = 28;

export const ganttScales: ReadonlyArray<{ readonly value: GanttScale; readonly label: string }> = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'quarter', label: 'Quarter' },
  { value: 'year', label: 'Year' },
];
const scaleNames = ['day', 'week', 'month', 'quarter', 'year'] as const;
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const short = (ms: number) => shortDate.format(ms);

type Span = { readonly start: number; readonly end: number; readonly label: string };
const run = (
  from: number,
  to: number,
  advance: (ms: number) => number,
  name: (ms: number) => string,
) => {
  const spans: Array<Span> = [];
  for (let ms = from; ms < to; ms = advance(ms)) {
    spans.push({ start: ms, end: Math.min(advance(ms), to), label: name(ms) });
  }
  return spans;
};
const day = (ms: number) => shiftDays(ms, 1);
const week = (ms: number) => shiftDays(ms, 7);
const month = (ms: number) => shiftMonths(ms, 1);
const quarter = (ms: number) => shiftMonths(ms, 3);
const weekLabel = (ms: number) => `${text.monthShort(ms)} ${text.day(ms)}`;
const startOfQuarter = (ms: number) => shiftMonths(monthStart(ms), -(new Date(ms).getMonth() % 3));

/** The timeline around an anchor day: heading spans over cells, and the width of one cell. */
function windowOf(scale: GanttScale, anchor: number) {
  const a = dayStart(anchor);
  const weekOf = weekStart(a, 0);
  switch (scale) {
    case 'day': {
      const start = shiftDays(a, -1);
      const end = shiftDays(a, 2);
      const hours = run(
        start,
        end,
        (ms) => atMinutes(ms, new Date(ms).getHours() * 60 + 60),
        (ms) => {
          const h = new Date(ms).getHours();
          return `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'AM' : 'PM'}`;
        },
      );
      return { start, end, cellPx: 56, cells: hours, groups: run(start, end, day, text.full) };
    }
    case 'week': {
      const start = shiftDays(weekOf, -7);
      const end = shiftDays(start, 21);
      const days = run(start, end, day, (ms) => `${text.weekday(ms)} ${text.day(ms)}`);
      return { start, end, cellPx: 56, cells: days, groups: run(start, end, week, weekLabel) };
    }
    case 'month': {
      const start = shiftDays(weekOf, -14);
      const end = shiftDays(start, 56);
      const days = run(start, end, day, (ms) => `${text.weekday(ms)} ${text.day(ms)}`);
      return { start, end, cellPx: 40, cells: days, groups: run(start, end, week, weekLabel) };
    }
    case 'quarter': {
      const start = shiftMonths(startOfQuarter(a), -3);
      const end = shiftMonths(start, 9);
      const weeks = run(weekStart(start, 0), end, week, weekLabel).map((s) => ({
        ...s,
        start: Math.max(s.start, start),
      }));
      return {
        start,
        end,
        cellPx: 72,
        cells: weeks,
        groups: run(start, end, month, text.monthLong),
      };
    }
    case 'year': {
      const start = shiftMonths(monthStart(a), -new Date(a).getMonth());
      const end = shiftMonths(start, 24);
      const quarters = run(
        start,
        end,
        quarter,
        (ms) => `Q${Math.floor(new Date(ms).getMonth() / 3) + 1} ${text.year(ms)}`,
      );
      return {
        start,
        end,
        cellPx: 80,
        cells: run(start, end, month, text.monthShort),
        groups: quarters,
      };
    }
  }
}

const titleOf = (scale: GanttScale, anchor: number) => {
  switch (scale) {
    case 'day': {
      return text.full(anchor);
    }
    case 'week': {
      const first = weekStart(anchor, 0);
      return `${text.monthShort(first)} ${text.day(first)} - ${short(shiftDays(first, 6))}, ${text.year(anchor)}`;
    }
    case 'month': {
      return `${text.monthLong(anchor)} ${text.year(anchor)}`;
    }
    case 'quarter': {
      return `Q${Math.floor(new Date(anchor).getMonth() / 3) + 1} ${text.year(anchor)}`;
    }
    case 'year': {
      return text.year(anchor);
    }
  }
};
const steppers: Record<GanttScale, (anchor: number, direction: number) => number> = {
  day: (anchor, direction) => shiftDays(anchor, direction),
  week: (anchor, direction) => shiftDays(anchor, 7 * direction),
  month: (anchor, direction) => shiftMonths(anchor, direction),
  quarter: (anchor, direction) => shiftMonths(anchor, 3 * direction),
  year: (anchor, direction) => shiftMonths(anchor, 12 * direction),
};

const TaskSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  parent: Schema.String,
  start: Schema.Number,
  end: Schema.Number,
  progress: Schema.Number,
  color: Schema.Number,
});
const ScaleSchema = Schema.Literals(scaleNames);
export const ganttMessage = UiSchema.TaggedEnum({
  ScaleChosen: { scale: ScaleSchema },
  Zoomed: { direction: Schema.Number },
  Stepped: { direction: Schema.Number },
  WentToday: {},
  Toggled: { id: Schema.String },
  Selected: { id: Schema.String },
});
const events = UiSchema.TaggedEnum({
  ScaleChanged: { scale: ScaleSchema },
  TaskSelected: { id: Schema.String },
});
export const ganttSpec = {
  name: 'DesignSystemGanttChart',
  props: Schema.Struct({
    tasks: Schema.Array(TaskSchema),
    defaultScale: ScaleSchema,
    /** Now, in epoch ms. */
    today: Schema.Number,
    /** Epoch ms of the day to center on. */
    defaultDate: Schema.Number,
    label: Schema.String,
    resourcesLabel: Schema.String,
  }),
  model: Schema.Struct({
    scale: ScaleSchema,
    anchor: Schema.Number,
    /** The ids of the groups folded away. */
    collapsed: Schema.Array(Schema.String),
    /** The id of the task being inspected, or an empty string. */
    selected: Schema.String,
  }),
  message: ganttMessage,
  events,
} as const;
type Props = typeof ganttSpec.props.Type;
type Model = typeof ganttSpec.model.Type;
type Update = Component.Update<Model, typeof ganttMessage.Type, typeof events.Type, Props>;

const rescale = ($: Update, scale: GanttScale) =>
  scale === $.model.scale ? $.model : $.evolve({ scale }).emit(events.ScaleChanged({ scale }));

export const ganttBehavior = {
  init: ($: { readonly props: Props }): Model => ({
    scale: $.props.defaultScale,
    anchor: dayStart($.props.defaultDate),
    collapsed: [],
    selected: '',
  }),
  update: ($: Update, m: typeof ganttMessage.Type) => {
    const { model } = $;
    switch (m._tag) {
      case 'ScaleChosen': {
        return rescale($, m.scale);
      }
      case 'Zoomed': {
        const at = ganttScales.findIndex((s) => s.value === model.scale) + m.direction;
        return rescale(
          $,
          ganttScales[Math.min(ganttScales.length - 1, Math.max(0, at))]?.value ?? model.scale,
        );
      }
      case 'Stepped': {
        return $.evolve({ anchor: steppers[model.scale](model.anchor, m.direction) });
      }
      case 'WentToday': {
        return $.evolve({ anchor: dayStart($.props.today) });
      }
      case 'Toggled': {
        return $.evolve({
          collapsed: model.collapsed.includes(m.id)
            ? model.collapsed.filter((id) => id !== m.id)
            : [...model.collapsed, m.id],
        });
      }
      case 'Selected': {
        return m.id === model.selected
          ? $.evolve({ selected: '' })
          : $.evolve({ selected: m.id }).emit(events.TaskSelected({ id: m.id }));
      }
    }
  },
};

const percent = (n: number) => Math.min(100, Math.max(0, n));

export function ganttBindings<M>(o: GanttChartOptions<M>) {
  return {
    key: o.key,
    props: {
      tasks: o.tasks.map((t) => ({
        id: t.id,
        title: t.title,
        parent: t.parent ?? '',
        start: t.start,
        end: t.end,
        progress: percent(t.progress ?? 0),
        color: t.color ?? 1,
      })),
      defaultScale: o.defaultScale ?? 'month',
      today: o.today,
      defaultDate: o.defaultDate ?? o.today,
      label: o.label ?? 'Gantt chart',
      resourcesLabel: o.resourcesLabel ?? 'Resources',
    },
    onEmit: {
      ScaleChanged: ({ scale }: { scale: GanttScale }) => o.onScaleChange?.(scale),
      TaskSelected: ({ id }: { id: string }) => o.onTaskSelect?.(id),
    },
  };
}

export type GanttRow = {
  readonly id: string;
  readonly title: string;
  readonly depth: number;
  readonly group: boolean;
  readonly collapsed: boolean;
  readonly selected: boolean;
  readonly color: ReturnType<typeof clampColor>;
  readonly progress: number;
  /** `Jan 3 - Jan 9`, the last day inclusive. */
  readonly range: string;
  /** The accessible name of the row's bar. */
  readonly label: string;
  /** The bar as percentages of the timeline, or null when it lies outside the window. */
  readonly bar: { readonly left: number; readonly width: number } | null;
};

type Flat = typeof TaskSchema.Type & {
  readonly depth: number;
  readonly group: boolean;
  readonly weight: number;
};
type Part = { start: number; end: number; weight: number; done: number };

/** Rows in display order, with each group's span and progress rolled up from its children. */
function flatten(tasks: Props['tasks']): ReadonlyArray<Flat> {
  const out: Array<Flat> = [];
  const walk = (parent: string, depth: number): Part => {
    let total: Part = { start: Infinity, end: -Infinity, weight: 0, done: 0 };
    for (const t of tasks.filter((x) => x.parent === parent)) {
      const slot = out.length;
      out.push({ ...t, depth, group: false, weight: 0 });
      const weight = Math.max(1, t.end - t.start);
      const group = tasks.some((x) => x.parent === t.id);
      const part: Part = group
        ? walk(t.id, depth + 1)
        : { start: t.start, end: t.end, weight, done: weight * t.progress };
      out[slot] = {
        ...t,
        depth,
        group,
        weight: part.weight,
        start: part.start,
        end: part.end,
        progress: group ? Math.round(part.done / Math.max(1, part.weight)) : t.progress,
      };
      total = {
        start: Math.min(total.start, part.start),
        end: Math.max(total.end, part.end),
        weight: total.weight + part.weight,
        done: total.done + part.done,
      };
    }
    return total;
  };
  walk('', 0);
  return out;
}

/** What the views draw: the heading spans, the visible rows with their bars, and the inspected task. */
export function ganttScene(props: Props, model: Model) {
  const now = props.today;
  const win = windowOf(model.scale, model.anchor);
  const length = win.end - win.start;
  const pct = (ms: number) => ((ms - win.start) / length) * 100;
  const flat = flatten(props.tasks);
  const hidden = (row: Flat) => {
    for (let p = row.parent; p !== '';) {
      if (model.collapsed.includes(p)) {
        return true;
      }
      p = flat.find((x) => x.id === p)?.parent ?? '';
    }
    return false;
  };
  const rows: ReadonlyArray<GanttRow> = flat
    .filter((row) => !hidden(row))
    .map((row) => {
      const range = `${short(row.start)} - ${short(Math.max(row.start, row.end - 1))}`;
      const left = Math.max(0, pct(row.start));
      const right = Math.min(100, pct(row.end));
      return {
        id: row.id,
        title: row.title,
        depth: row.depth,
        group: row.group,
        collapsed: model.collapsed.includes(row.id),
        selected: row.id === model.selected,
        color: clampColor(row.color),
        progress: row.progress,
        range,
        label: `${row.title}, ${range}, ${row.progress}% complete`,
        bar:
          row.end > win.start && row.start < win.end
            ? { left, width: Math.max(0, right - left) }
            : null,
      };
    });
  const widthOf = (c: Span) => ((c.end - c.start) / length) * 100;
  const dailyScale = model.scale === 'week' || model.scale === 'month';
  const zoom = ganttScales.findIndex((s) => s.value === model.scale);
  return {
    label: props.label,
    resourcesLabel: props.resourcesLabel,
    scale: model.scale,
    title: titleOf(model.scale, model.anchor),
    cells: win.cells.map((c, i) => ({
      key: `${i}-${c.start}`,
      label: c.label,
      width: widthOf(c),
      weekend: dailyScale && [0, 6].includes(new Date(c.start).getDay()),
    })),
    groups: win.groups.map((g) => ({ key: String(g.start), label: g.label, width: widthOf(g) })),
    /** Points or pixels across the whole timeline. */
    width: win.cells.length * win.cellPx,
    rows,
    zoomLabel: ganttScales[zoom]?.label ?? '',
    canZoomIn: zoom > 0,
    canZoomOut: zoom < ganttScales.length - 1,
    today: now >= win.start && now < win.end ? pct(now) : null,
    selected: rows.find((r) => r.selected) ?? null,
  };
}
export type GanttScene = ReturnType<typeof ganttScene>;
