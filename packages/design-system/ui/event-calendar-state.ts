import {
  addDays,
  addMonths,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from '@repo/design-system/ui/calendar-dates';
import type {
  EventCalendarOptions,
  EventCalendarView,
  SchedulingColor,
} from '@repo/design-system/ui/event-calendar-options';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

export const dayStart = (ms: number) => startOfDay(new Date(ms)).getTime();
export const shiftDays = (ms: number, n: number) => addDays(new Date(ms), n).getTime();
export const shiftMonths = (ms: number, n: number) => addMonths(new Date(ms), n).getTime();
export const monthStart = (ms: number) => startOfMonth(new Date(ms)).getTime();
export const weekStart = (ms: number, weekStartsOn: number) =>
  startOfWeek(new Date(ms), weekStartsOn).getTime();
export const minutesOf = (ms: number) => {
  const d = new Date(ms);
  return d.getHours() * 60 + d.getMinutes();
};
export const atMinutes = (day: number, minutes: number) => {
  const d = new Date(day);
  d.setHours(0, minutes, 0, 0);
  return d.getTime();
};

const fmt = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat('en-US', options);
  return (ms: number) => f.format(ms);
};
export const text = {
  weekday: fmt({ weekday: 'short' }),
  weekdayLong: fmt({ weekday: 'long' }),
  monthShort: fmt({ month: 'short' }),
  monthLong: fmt({ month: 'long' }),
  day: fmt({ day: 'numeric' }),
  year: fmt({ year: 'numeric' }),
  full: fmt({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
};
const hour12 = (h: number) => (h % 12 === 0 ? 12 : h % 12);
/** `9:30 AM`. */
export const timeText = (ms: number) => {
  const d = new Date(ms);
  const h = d.getHours();
  return `${hour12(h)}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const hourLabel = (h: number) => `${hour12(h)} ${h < 12 ? 'AM' : 'PM'}`;

export const eventCalendarViews: ReadonlyArray<{
  readonly value: EventCalendarView;
  readonly label: string;
}> = [
  { value: 'month', label: 'Month' },
  { value: 'week', label: 'Week' },
  { value: 'day', label: 'Day' },
  { value: 'agenda', label: 'Agenda' },
];
const viewNames = ['month', 'week', 'day', 'agenda'] as const;
export const HOUR_HEIGHT = 48;
const AGENDA_DAYS = 30;
const MONTH_CHIPS = 3;

const viewDays = { week: 7, day: 1, agenda: AGENDA_DAYS, month: 42 } as const;
/** The days a view shows around its anchor day. */
export function rangeDays(view: EventCalendarView, anchor: number, weekStartsOn: number) {
  const first =
    view === 'day' || view === 'agenda'
      ? dayStart(anchor)
      : weekStart(view === 'month' ? monthStart(anchor) : anchor, weekStartsOn);
  return Array.from({ length: viewDays[view] }, (_, i) => shiftDays(first, i));
}

const span = (days: ReadonlyArray<number>) => {
  const first = days[0] ?? 0;
  const last = days.at(-1) ?? first;
  const sameYear = text.year(first) === text.year(last);
  const sameMonth = sameYear && text.monthShort(first) === text.monthShort(last);
  const from = `${text.monthShort(first)} ${text.day(first)}`;
  if (sameMonth) {
    return `${from} - ${text.day(last)}, ${text.year(last)}`;
  }
  return sameYear
    ? `${from} - ${text.monthShort(last)} ${text.day(last)}, ${text.year(last)}`
    : `${from}, ${text.year(first)} - ${text.monthShort(last)} ${text.day(last)}, ${text.year(last)}`;
};
export const calendarTitle = (
  view: EventCalendarView,
  anchor: number,
  days: ReadonlyArray<number>,
) => {
  if (view === 'month') {
    return `${text.monthLong(anchor)} ${text.year(anchor)}`;
  }
  return view === 'day' ? text.full(days[0] ?? anchor) : span(days);
};
const stepAnchor = (view: EventCalendarView, anchor: number, direction: number) =>
  view === 'month' ? shiftMonths(anchor, direction) : shiftDays(anchor, viewDays[view] * direction);

export const clampColor = (n: number): SchedulingColor =>
  n === 2 || n === 3 || n === 4 || n === 5 ? n : 1;

const EventSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  start: Schema.Number,
  end: Schema.Number,
  allDay: Schema.Boolean,
  color: Schema.Number,
});
const ViewSchema = Schema.Literals(viewNames);

export const eventCalendarMessage = UiSchema.TaggedEnum({
  ViewChosen: { view: ViewSchema },
  Stepped: { direction: Schema.Number },
  WentToday: {},
  Selected: { id: Schema.String },
  OpenedDay: { day: Schema.Number },
  Created: {},
});
const events = UiSchema.TaggedEnum({
  ViewChanged: { view: ViewSchema, start: Schema.Number, end: Schema.Number },
  EventSelected: { id: Schema.String },
  EventCreated: EventSchema.fields,
});
export const eventCalendarSpec = {
  name: 'DesignSystemEventCalendar',
  props: Schema.Struct({
    events: Schema.Array(EventSchema),
    defaultView: ViewSchema,
    today: Schema.Number,
    defaultDate: Schema.Number,
    weekStartsOn: Schema.Number,
    dayStartHour: Schema.Number,
    dayEndHour: Schema.Number,
    label: Schema.String,
  }),
  model: Schema.Struct({
    view: ViewSchema,
    anchor: Schema.Number,
    /** The id of the event being inspected, or an empty string. */
    selected: Schema.String,
    /** The events the New event button added. */
    created: Schema.Array(EventSchema),
  }),
  message: eventCalendarMessage,
  events,
} as const;
type Props = typeof eventCalendarSpec.props.Type;
type Model = typeof eventCalendarSpec.model.Type;
type Update = Component.Update<Model, typeof eventCalendarMessage.Type, typeof events.Type, Props>;

const rangeOf = (props: Props, view: EventCalendarView, anchor: number) => {
  const days = rangeDays(view, anchor, props.weekStartsOn);
  return { view, start: days[0] ?? anchor, end: shiftDays(days.at(-1) ?? anchor, 1) };
};
const moved = ($: Update, view: EventCalendarView, anchor: number) =>
  $.evolve({ view, anchor }).emit(events.ViewChanged(rangeOf($.props, view, anchor)));

export const eventCalendarBehavior = {
  init: ($: { readonly props: Props }): Model => ({
    view: $.props.defaultView,
    anchor: dayStart($.props.defaultDate),
    selected: '',
    created: [],
  }),
  update: ($: Update, m: typeof eventCalendarMessage.Type) => {
    const { model, props } = $;
    switch (m._tag) {
      case 'ViewChosen': {
        return m.view === model.view ? model : moved($, m.view, model.anchor);
      }
      case 'Stepped': {
        return moved($, model.view, stepAnchor(model.view, model.anchor, m.direction));
      }
      case 'WentToday': {
        return moved($, model.view, dayStart(props.today));
      }
      case 'OpenedDay': {
        return moved($, 'day', dayStart(m.day));
      }
      case 'Selected': {
        return m.id === model.selected
          ? $.evolve({ selected: '' })
          : $.evolve({ selected: m.id }).emit(events.EventSelected({ id: m.id }));
      }
      case 'Created': {
        const hour = Math.min(Math.max(9, props.dayStartHour), Math.max(0, props.dayEndHour - 1));
        const start = atMinutes(model.anchor, hour * 60);
        const made = {
          id: `new-${model.created.length + 1}`,
          title: 'New event',
          start,
          end: start + 3_600_000,
          allDay: false,
          color: 1,
        };
        return $.evolve({ created: [...model.created, made], selected: made.id }).emit(
          events.EventCreated(made),
        );
      }
    }
  },
};

export function eventCalendarBindings<M>(o: EventCalendarOptions<M>) {
  return {
    key: o.key,
    props: {
      events: o.events.map((e) => ({
        id: e.id,
        title: e.title,
        start: e.start,
        end: e.end,
        allDay: e.allDay === true,
        color: e.color ?? 1,
      })),
      defaultView: o.defaultView ?? 'week',
      today: o.today,
      defaultDate: o.defaultDate ?? o.today,
      weekStartsOn: o.weekStartsOn ?? 0,
      dayStartHour: o.dayStartHour ?? 8,
      dayEndHour: o.dayEndHour ?? 18,
      label: o.label ?? 'Event calendar',
    },
    onEmit: {
      ViewChanged: (range: { view: EventCalendarView; start: number; end: number }) =>
        o.onRangeChange?.(range),
      EventSelected: ({ id }: { id: string }) => o.onEventSelect?.(id),
      EventCreated: (e: typeof EventSchema.Type) =>
        o.onEventCreate?.({ ...e, color: clampColor(e.color) }),
    },
  };
}

export type SceneEvent = {
  readonly id: string;
  readonly title: string;
  readonly start: number;
  readonly end: number;
  readonly allDay: boolean;
  readonly color: SchedulingColor;
  /** The accessible name: the title and when. */
  readonly label: string;
  /** The start time, or an empty string for an all-day event. */
  readonly time: string;
  readonly range: string;
  readonly selected: boolean;
};
export type PlacedEvent = {
  readonly event: SceneEvent;
  /** Minutes from the top of the grid, and how many. */
  readonly top: number;
  readonly height: number;
  readonly col: number;
  readonly cols: number;
};
export type SceneDay = {
  readonly ms: number;
  readonly weekday: string;
  readonly number: string;
  /** `Mon 12`. */
  readonly label: string;
  readonly full: string;
  readonly today: boolean;
  readonly outside: boolean;
  readonly events: ReadonlyArray<SceneEvent>;
  readonly allDay: ReadonlyArray<SceneEvent>;
  readonly chips: ReadonlyArray<SceneEvent>;
  readonly more: number;
  readonly placed: ReadonlyArray<PlacedEvent>;
};

/** Minute spans of a day's events, side by side where they overlap. */
function placeDay(
  items: ReadonlyArray<{
    readonly event: SceneEvent;
    readonly start: number;
    readonly end: number;
  }>,
  boundsStart: number,
): ReadonlyArray<PlacedEvent> {
  const sorted = items.toSorted((a, b) => a.start - b.start || b.end - a.end);
  const out: Array<PlacedEvent> = [];
  let cluster: Array<{ item: (typeof sorted)[number]; col: number }> = [];
  let clusterEnd = -1;
  const columnEnds: Array<number> = [];
  const flush = () => {
    const cols = Math.max(1, ...cluster.map((c) => c.col + 1));
    for (const { item, col } of cluster) {
      out.push({
        event: item.event,
        top: item.start - boundsStart,
        height: item.end - item.start,
        col,
        cols,
      });
    }
    cluster = [];
    clusterEnd = -1;
    columnEnds.length = 0;
  };
  for (const item of sorted) {
    if (cluster.length > 0 && item.start >= clusterEnd) {
      flush();
    }
    const free = columnEnds.findIndex((end) => end <= item.start);
    const col = free === -1 ? columnEnds.length : free;
    columnEnds[col] = item.end;
    cluster.push({ item, col });
    clusterEnd = Math.max(clusterEnd, item.end);
  }
  flush();
  return out;
}

/** What the views draw: the days of the range with their events, laid out for the view. */
export function eventCalendarScene(props: Props, model: Model) {
  const now = props.today;
  const view: EventCalendarView = model.view;
  const days = rangeDays(view, model.anchor, props.weekStartsOn);
  const today = dayStart(now);
  const boundsStart = props.dayStartHour * 60;
  const boundsEnd = Math.max(boundsStart + 60, props.dayEndHour * 60);
  const all: ReadonlyArray<SceneEvent> = [...props.events, ...model.created].map((e) => {
    const range = `${timeText(e.start)} - ${timeText(e.end)}`;
    return {
      ...e,
      color: clampColor(e.color),
      range: e.allDay ? 'All day' : range,
      time: e.allDay ? '' : timeText(e.start),
      label: e.allDay ? `${e.title}, all day` : `${e.title}, ${range}`,
      selected: e.id === model.selected,
    };
  });
  const eventsOn = (day: number) => {
    const next = shiftDays(day, 1);
    return all
      .filter((e) => e.start < next && (e.end > day || (e.end === e.start && e.start >= day)))
      .toSorted((a, b) => Number(b.allDay) - Number(a.allDay) || a.start - b.start);
  };
  const month = new Date(model.anchor).getMonth();
  const timed = view === 'week' || view === 'day';
  const sceneDays: ReadonlyArray<SceneDay> = days.map((ms) => {
    const list = eventsOn(ms);
    const spans = list
      .filter((e) => !e.allDay)
      .map((event) => {
        const start = Math.max(boundsStart, event.start >= ms ? minutesOf(event.start) : 0);
        const endsLater = dayStart(Math.max(event.start, event.end - 1)) > ms;
        const end = endsLater ? 1440 : minutesOf(event.end);
        return { event, start, end: Math.min(boundsEnd, Math.max(end, start + 15)) };
      })
      .filter((s) => s.start < boundsEnd && s.end > boundsStart);
    return {
      ms,
      weekday: text.weekday(ms),
      number: text.day(ms),
      label: `${text.weekday(ms)} ${text.day(ms)}`,
      full: text.full(ms),
      today: ms === today,
      outside: new Date(ms).getMonth() !== month,
      events: list,
      allDay: list.filter((e) => e.allDay),
      chips: list.slice(0, MONTH_CHIPS),
      more: Math.max(0, list.length - MONTH_CHIPS),
      placed: timed ? placeDay(spans, boundsStart) : [],
    };
  });
  const nowMinutes = minutesOf(now);
  const todayIndex = days.indexOf(today);
  return {
    view,
    label: props.label,
    title: calendarTitle(view, model.anchor, days),
    weekdays: sceneDays.slice(0, 7).map((d) => d.weekday),
    days: sceneDays,
    weeks: Array.from({ length: 6 }, (_, r) => sceneDays.slice(r * 7, r * 7 + 7)),
    agenda: sceneDays.filter((d) => d.events.length > 0),
    hours: Array.from({ length: Math.ceil((boundsEnd - boundsStart) / 60) }, (_, i) => ({
      key: String(i),
      label: i === 0 ? '' : hourLabel(props.dayStartHour + i),
    })),
    minutes: boundsEnd - boundsStart,
    nowTop:
      timed && todayIndex !== -1 && nowMinutes >= boundsStart && nowMinutes <= boundsEnd
        ? nowMinutes - boundsStart
        : null,
    nowDay: todayIndex,
    selected: all.find((e) => e.selected) ?? null,
  };
}
export type EventCalendarScene = ReturnType<typeof eventCalendarScene>;
