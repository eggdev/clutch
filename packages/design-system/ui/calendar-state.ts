import { TZDate } from '@date-fns/tz';
import { makeLib, mk, startOfDay, toZone } from '@repo/design-system/ui/calendar-dates';
import type { GridConfig, MoveBy } from '@repo/design-system/ui/calendar-grid';
import {
  buildMonths,
  clampMonth,
  createGetModifiers,
  dayFromKey,
  daysOf,
  focusTargetOf,
  initialMonthOf,
  nextFocusOf,
  nextMonthOf,
  previousMonthOf,
} from '@repo/design-system/ui/calendar-grid';
import {
  convertMatchers,
  isSelectedOn,
  selectionFromTimes,
  selectionToTimes,
  selectValue,
  zonedSelection,
} from '@repo/design-system/ui/calendar-matchers';
import type { Matchers, SelectionTimes } from '@repo/design-system/ui/calendar-matchers';
import type {
  CalendarOptions,
  CalendarSelection,
  DayModifiers,
} from '@repo/design-system/ui/calendar-options';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

/** The options a calendar instance reads, with the host's parts and callbacks left out of the type. */
export type CalendarSettings = CalendarOptions<unknown, unknown, never, unknown>;
export const CalendarSettingsSchema = Schema.declare(
  (input): input is CalendarSettings => typeof input === 'object' && input !== null,
);
const DateSchema = Schema.declare((input): input is Date => input instanceof Date);
/** A calendar selection in a model or an event: a day, days, a range or none. */
export const CalendarSelectionSchema = Schema.declare(
  (input): input is CalendarSelection =>
    input === undefined || input instanceof Date || typeof input === 'object',
);
const Flags = Schema.Record(Schema.String, Schema.Union([Schema.Boolean, Schema.Undefined]));
const Times = Schema.Union([
  Schema.Number,
  Schema.Array(Schema.Number),
  Schema.Struct({ from: Schema.optional(Schema.Number), to: Schema.optional(Schema.Number) }),
  Schema.Undefined,
]);

export const calendarMessage = UiSchema.TaggedEnum({
  ClickedPrevious: {},
  ClickedNext: {},
  ClickedDay: { key: Schema.String, disabled: Schema.Boolean, modifiers: Flags },
  FocusedDay: { key: Schema.String, modifiers: Flags },
  BlurredDay: { key: Schema.String, modifiers: Flags },
  EnteredDay: { key: Schema.String, modifiers: Flags },
  LeftDay: { key: Schema.String, modifiers: Flags },
  PressedKey: { key: Schema.String, shift: Schema.Boolean, day: Schema.String, modifiers: Flags },
  /** A month or year dropdown: `time` is the month it sits in, `value` the month (0-11) or year chosen. */
  ChangedMonth: { time: Schema.Number, value: Schema.Number },
  ChangedYear: { time: Schema.Number, value: Schema.Number },
  /** Native: a caption dropdown opens its option sheet (`month-<time>` or `year-<time>`), or it closes. */
  OpenedSheet: { name: Schema.String },
  ClosedSheet: {},
});
export type CalendarMessage = typeof calendarMessage.Type;

const DayPayload = { date: DateSchema, modifiers: Flags, key: Schema.String };
export const calendarEvents = UiSchema.TaggedEnum({
  Selected: { value: CalendarSelectionSchema, ...DayPayload },
  MonthChanged: { month: DateSchema },
  PreviousClicked: { month: DateSchema },
  NextClicked: { month: DateSchema },
  DayClicked: DayPayload,
  DayFocused: DayPayload,
  DayBlurred: DayPayload,
  DayKeyDown: DayPayload,
  DayMouseEnter: DayPayload,
  DayMouseLeave: DayPayload,
});

const calendarModel = Schema.Struct({
  /** The first month shown, when the caller does not control `month`. */
  month: Schema.Number,
  /** The selection, when the caller gave no `onSelect`. */
  selected: Times,
  /** react-day-picker's `focused`, as a day key. */
  focused: Schema.NullOr(Schema.String),
  lastFocused: Schema.NullOr(Schema.String),
  /** Native: the caption dropdown whose option sheet is open. */
  sheet: Schema.NullOr(Schema.String),
});
export const calendarSpec = {
  name: 'DesignSystemCalendar',
  props: Schema.Struct({ settings: CalendarSettingsSchema }),
  model: calendarModel,
  message: calendarMessage,
  events: calendarEvents,
} as const;
type Model = typeof calendarModel.Type;
type Events = typeof calendarEvents.Type;
type Props = { readonly settings: CalendarSettings };

/** The settings read in the calendar's zone. */
export function configOf(settings: CalendarSettings): GridConfig {
  const { timeZone } = settings;
  const zoned = (date: Date | undefined) =>
    date === undefined || timeZone === undefined ? date : toZone(date, timeZone);
  const broadcastCalendar = settings.broadcastCalendar === true;
  const ISOWeek = settings.ISOWeek === true;
  const lib = makeLib(
    settings.locale,
    broadcastCalendar ? 1 : settings.weekStartsOn,
    timeZone,
    settings.numerals,
  );
  const modifiers: Record<string, Matchers> = {};
  for (const [name, value] of Object.entries(settings.modifiers ?? {})) {
    modifiers[name] = convertMatchers(value, timeZone) ?? false;
  }
  return {
    lib,
    mode: settings.mode,
    numberOfMonths: settings.numberOfMonths ?? 1,
    showOutsideDays: settings.showOutsideDays ?? true,
    today: startOfDay(zoned(settings.today) ?? settings.today),
    disabled: convertMatchers(settings.disabled, timeZone),
    hidden: convertMatchers(settings.hidden, timeZone),
    modifiers: settings.modifiers === undefined ? undefined : modifiers,
    startMonth: zoned(settings.startMonth),
    endMonth: zoned(settings.endMonth),
    month: zoned(settings.month),
    defaultMonth: zoned(settings.defaultMonth),
    weekStartsOn: broadcastCalendar || ISOWeek ? 1 : lib.weekStartsOn,
    ISOWeek,
    broadcastCalendar,
    timeZone,
    captionLayout: settings.captionLayout,
    disableNavigation: settings.disableNavigation === true,
    pagedNavigation: settings.pagedNavigation === true,
    reverseMonths: settings.reverseMonths === true,
    fixedWeeks: settings.fixedWeeks === true,
    required: settings.required === true,
    min: settings.min,
    max: settings.max,
    controlled: settings.onSelect !== undefined,
    selected: zonedSelection(settings.selected, timeZone),
  };
}

/** A time as a date in the calendar's zone. */
export const dateIn = (config: GridConfig) => (time: number) =>
  config.timeZone === undefined ? new Date(time) : new TZDate(time, config.timeZone);

/** The first month shown: the controlled month, or the month the model holds. */
export const firstMonthOf = (config: GridConfig, modelMonth: number): Date =>
  config.month === undefined ? dateIn(config)(modelMonth) : initialMonthOf(config);

/** The selection shown: the caller's, or the one the calendar keeps. */
export const selectionOf = (config: GridConfig, selected: SelectionTimes): CalendarSelection =>
  config.controlled ? config.selected : selectionFromTimes(selected, dateIn(config));

const navKeys = new Set(['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'PageUp', 'PageDown']);
/** The keys that move the focused day: the day buttons cancel their default. */
export const isNavKey = (key: string) => navKeys.has(key) || key === 'Home' || key === 'End';

type KeyMove = readonly [MoveBy, 'before' | 'after'];
const keyMoves: Readonly<Record<string, (shift: boolean, rtl: boolean) => KeyMove>> = {
  ArrowLeft: (shift, rtl) => [shift ? 'month' : 'day', rtl ? 'after' : 'before'],
  ArrowRight: (shift, rtl) => [shift ? 'month' : 'day', rtl ? 'before' : 'after'],
  ArrowDown: (shift) => [shift ? 'year' : 'week', 'after'],
  ArrowUp: (shift) => [shift ? 'year' : 'week', 'before'],
  PageUp: (shift) => [shift ? 'year' : 'month', 'before'],
  PageDown: (shift) => [shift ? 'year' : 'month', 'after'],
  Home: () => ['startOfWeek', 'before'],
  End: () => ['endOfWeek', 'after'],
};

function keyMove(key: string, shift: boolean, rtl: boolean): KeyMove | undefined {
  return keyMoves[key]?.(shift, rtl);
}

type Update = Component.Update<Model, CalendarMessage, Events, Props>;
type Step = ReturnType<Update['evolve']>;

function goToMonth($: Update, step: Step, month: Date): Step {
  if ($.props.settings.disableNavigation === true) {
    return step;
  }
  const moved =
    $.props.settings.month === undefined ? step.evolve({ month: month.getTime() }) : step;
  return moved.emit(calendarEvents.MonthChanged({ month }));
}

function stepMonth($: Update, which: 'previous' | 'next'): Step | Model {
  const config = configOf($.props.settings);
  const first = firstMonthOf(config, $.model.month);
  const target = which === 'previous' ? previousMonthOf(config, first) : nextMonthOf(config, first);
  if (target === undefined) {
    return $.model;
  }
  // react-day-picker: `goToMonth(target)`, then `onPrevClick(target)` / `onNextClick(target)`.
  const moved = goToMonth($, $.evolve({}), clampMonth(config, target));
  return moved.emit(
    which === 'previous'
      ? calendarEvents.PreviousClicked({ month: target })
      : calendarEvents.NextClicked({ month: target }),
  );
}

const shownKeys = (config: GridConfig, modelMonth: number) =>
  new Set(daysOf(buildMonths(config, firstMonthOf(config, modelMonth))).map((day) => day.key));

function pressDay($: Update, key: string, disabled: boolean, modifiers: DayModifiers) {
  const next = $.evolve({ focused: key });
  const config = configOf($.props.settings);
  const { date } = dayFromKey(config, key);
  const clicked = calendarEvents.DayClicked({ date, modifiers, key: '' });
  if (disabled) {
    return next;
  }
  const picked = selectValue(config, selectionOf(config, $.model.selected), date);
  if (picked === null) {
    return next.emit(clicked);
  }
  const kept = config.controlled ? next : next.evolve({ selected: selectionToTimes(picked.value) });
  return kept.emit(
    calendarEvents.Selected({ value: picked.value, date, modifiers, key: '' }),
    clicked,
  );
}

function pressKey($: Update, key: string, shift: boolean, day: string, modifiers: DayModifiers) {
  const config = configOf($.props.settings);
  const notify = calendarEvents.DayKeyDown({ date: dayFromKey(config, day).date, modifiers, key });
  const move = keyMove(key, shift, $.props.settings.dir === 'rtl');
  const { focused } = $.model;
  const next =
    move === undefined || focused === null
      ? undefined
      : nextFocusOf(config, move[0], move[1], dayFromKey(config, focused));
  if (next === undefined) {
    return $.evolve({}).emit(notify);
  }
  const inCalendar = shownKeys(config, $.model.month).has(next.key);
  // `disableNavigation`: a day outside the shown months is not a move.
  if (config.disableNavigation && !inCalendar) {
    return $.evolve({}).emit(notify);
  }
  const moved = $.evolve({ focused: next.key });
  return (inCalendar ? moved : goToMonth($, moved, clampMonth(config, next.date))).emit(notify);
}

function blurDay($: Update, key: string, modifiers: DayModifiers) {
  // The blur of a day the focus already left (a page change drops the old
  // button) changes no state, and a day no longer shown is not heard.
  const config = configOf($.props.settings);
  const step =
    $.model.focused === key
      ? $.evolve({ lastFocused: $.model.focused, focused: null })
      : $.evolve({});
  return shownKeys(config, $.model.month).has(key)
    ? step.emit(
        calendarEvents.DayBlurred({ date: dayFromKey(config, key).date, modifiers, key: '' }),
      )
    : step;
}

function changeCaption($: Update, time: number, month: number | undefined, year?: number) {
  const config = configOf($.props.settings);
  const base = dateIn(config)(time);
  // date-fns `setYear` keeps the month and clamps the day: the first of a month never moves.
  const target = mk(base, year ?? base.getFullYear(), month ?? base.getMonth(), 1);
  return goToMonth($, $.evolve({ sheet: null }), clampMonth(config, target));
}

export const calendarState = {
  init: ($: { readonly props: Props }): Model => {
    const config = configOf($.props.settings);
    const first = initialMonthOf(config);
    let focused: string | null = null;
    if ($.props.settings.autoFocus === true) {
      const days = daysOf(buildMonths(config, first));
      const getModifiers = createGetModifiers(config, days);
      const isSelected = (date: Date) => isSelectedOn(config.mode, config.selected, date);
      focused = focusTargetOf(days, getModifiers, isSelected, null)?.key ?? null;
    }
    return {
      month: first.getTime(),
      selected: selectionToTimes(config.selected),
      focused,
      lastFocused: null,
      sheet: null,
    };
  },
  update: ($: Update, m: CalendarMessage): Step | Model => {
    const day = (key: string) => dayFromKey(configOf($.props.settings), key).date;
    switch (m._tag) {
      case 'ClickedPrevious': {
        return stepMonth($, 'previous');
      }
      case 'ClickedNext': {
        return stepMonth($, 'next');
      }
      case 'ClickedDay': {
        return pressDay($, m.key, m.disabled, m.modifiers);
      }
      case 'FocusedDay': {
        return $.evolve({ focused: m.key }).emit(
          calendarEvents.DayFocused({ date: day(m.key), modifiers: m.modifiers, key: '' }),
        );
      }
      case 'BlurredDay': {
        return blurDay($, m.key, m.modifiers);
      }
      case 'EnteredDay': {
        return $.emit(
          calendarEvents.DayMouseEnter({ date: day(m.key), modifiers: m.modifiers, key: '' }),
        );
      }
      case 'LeftDay': {
        return $.emit(
          calendarEvents.DayMouseLeave({ date: day(m.key), modifiers: m.modifiers, key: '' }),
        );
      }
      case 'PressedKey': {
        return pressKey($, m.key, m.shift, m.day, m.modifiers);
      }
      case 'ChangedMonth': {
        return changeCaption($, m.time, m.value);
      }
      case 'ChangedYear': {
        return changeCaption($, m.time, undefined, m.value);
      }
      case 'OpenedSheet': {
        return $.evolve({ sheet: m.name });
      }
      case 'ClosedSheet': {
        return $.evolve({ sheet: null });
      }
    }
  },
};
