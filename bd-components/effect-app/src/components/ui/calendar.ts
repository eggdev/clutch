import { format as dfFormat, getISOWeek, getWeek } from "date-fns"
import { enUS } from "date-fns/locale/en-US"
import type { Locale } from "date-fns"
import { Effect, Schema, Stream } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { buttonVariants } from "@/components/ui/button"
import { TZDate } from "@date-fns/tz"
import { ChevronLeft, ChevronRight, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"

// Calendar: shadcn's wrapper over react-day-picker 9.14, with its markup:
// `rdp-*` classes under the shadcn class map, `data-day`, `data-selected`,
// `data-today`, `data-outside`, `data-focused`, `aria-label`s like
// "Thursday, December 10th, 2026, selected", one tab stop, roving focus on
// the arrow keys, PageUp/PageDown, Home/End, single, multiple and range
// selection, disabled and hidden matchers, outside days, `today`, the dropdown
// caption layouts, week numbers (locale and ISO), `locale` (a date-fns locale,
// with the optional react-day-picker `labels`), `footer`, `dir`, `navLayout`,
// and the props below.
//
// - `animate`: react-day-picker's month transition. The old month's DOM is
//   cloned back in beside the new one and both get the `rdp-*_enter` /
//   `_exit` classes, as `useAnimation` does. Like the original, the motion
//   itself comes from CSS the page loads (react-day-picker's `style.css`); with
//   none loaded the classes do nothing.
// - `timeZone`: every date is read in the zone through `@date-fns/tz`'s
//   `TZDate`, as in react-day-picker, and the dates the calendar hands out are
//   TZDates.
// - `numerals`: the digits of every formatted number (`latn`, `arab`, `deva`...).
// - `broadcastCalendar`: weeks from Monday, each month as 4 or 5 broadcast weeks.
// - `components`: view functions keyed like react-day-picker's component names
//   (`Day`, `DayButton`, `Chevron`, ...). As in shadcn, passing `components`
//   replaces shadcn's own `Chevron` and `DayButton`.
// - `formatters`, `labels`, `modifiers`, `modifiersClassNames`,
//   `modifiersStyles`, `styles`, `style`.
// - `onDayClick`, `onDayFocus`, `onDayBlur`, `onDayKeyDown`, `onDayMouseEnter`,
//   `onDayMouseLeave`, `onPrevClick`, `onNextClick`: callbacks that return a
//   message, as `onSelect` does.
//
// Not ported: `dateLib` and `noonSafe` overrides, `useAdditionalWeekYearTokens`,
// `fromYear` / `toYear` (deprecated), `nonce`, `title`, `role`, `aria-label`.

// -----------------------------------------------------------------------------
// Dates (local time, or the zone's when a date is a TZDate)
// -----------------------------------------------------------------------------

export interface DateRange {
  readonly from?: Date | undefined
  readonly to?: Date | undefined
}

export type Matcher =
  | boolean
  | Date
  | ReadonlyArray<Date>
  | DateRange
  | { readonly before: Date }
  | { readonly after: Date }
  | { readonly before: Date; readonly after: Date }
  | { readonly dayOfWeek: number | ReadonlyArray<number> }
  | ((date: Date) => boolean)

/** `toTimeZone`: the same instant, read in the zone (reuses a TZDate already in it). */
const toZone = (date: Date, timeZone: string): TZDate =>
  date instanceof TZDate && date.timeZone === timeZone ? date : new TZDate(date, timeZone)

/** A date from wall-clock fields, in the zone `ref` is in. */
const mk = (ref: Date, year: number, month: number, day: number): Date =>
  ref instanceof TZDate ? new TZDate(year, month, day, ref.timeZone) : new Date(year, month, day)

const startOfDay = (d: Date) => mk(d, d.getFullYear(), d.getMonth(), d.getDate())
const addDays = (d: Date, n: number) => mk(d, d.getFullYear(), d.getMonth(), d.getDate() + n)
const startOfMonth = (d: Date) => mk(d, d.getFullYear(), d.getMonth(), 1)
const endOfMonth = (d: Date) => mk(d, d.getFullYear(), d.getMonth() + 1, 0)
/** date-fns `addMonths`: a day past the end of the target month clamps to its last day. */
const addMonths = (d: Date, n: number) => {
  const target = mk(d, d.getFullYear(), d.getMonth() + n, 1)
  const last = mk(d, target.getFullYear(), target.getMonth() + 1, 0).getDate()
  return mk(d, target.getFullYear(), target.getMonth(), Math.min(d.getDate(), last))
}
const addYears = (d: Date, n: number) => addMonths(d, n * 12)
const startOfWeek = (d: Date, weekStartsOn: number) => addDays(d, -((d.getDay() - weekStartsOn + 7) % 7))
const endOfWeek = (d: Date, weekStartsOn: number) => addDays(startOfWeek(d, weekStartsOn), 6)
const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
const isSameMonth = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()
const diffDays = (a: Date, b: Date) =>
  Math.round((Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) - Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / 86400000)
const diffMonths = (a: Date, b: Date) => (a.getFullYear() - b.getFullYear()) * 12 + a.getMonth() - b.getMonth()

/** `startOfBroadcastWeek`: Monday on or before the first of the date's month. */
const startOfBroadcastWeek = (date: Date): Date => {
  const first = startOfMonth(date)
  const dayOfWeek = first.getDay()
  if (dayOfWeek === 1) return first
  if (dayOfWeek === 0) return addDays(first, -6)
  return addDays(first, -(dayOfWeek - 1))
}
/** `getBroadcastWeeksInMonth`, as written there: 4 or 5 weeks. */
const broadcastWeeksInMonth = (month: Date): number => {
  const first = startOfMonth(month)
  const firstDayOfWeek = first.getDay() > 0 ? first.getDay() : 7
  const start = addDays(month, -firstDayOfWeek + 1)
  const last = addDays(start, 5 * 7 - 1)
  return month.getMonth() === last.getMonth() ? 5 : 4
}
const endOfBroadcastWeek = (date: Date): Date =>
  addDays(startOfBroadcastWeek(date), broadcastWeeksInMonth(date) * 7 - 1)

const pad = (n: number, length = 2) => String(n).padStart(length, "0")
const isoOf = (d: Date) => `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const monthIdOf = (d: Date) => `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}`

// -----------------------------------------------------------------------------
// Locale: react-day-picker's `DateLib` over date-fns
// -----------------------------------------------------------------------------

/** A date-fns locale, with react-day-picker's optional `labels`. */
export type CalendarLocale = Locale & { readonly labels?: Readonly<Record<string, unknown>> | undefined }

const defaultLocale: CalendarLocale = enUS

/** The locales whose month and year read year first (`DateLib.yearFirstLocales`). */
const YEAR_FIRST = new Set([
  "eu", "hu", "ja", "ja-Hira", "ja-JP", "ko", "ko-KR", "lt", "lt-LT", "lv", "lv-LV", "mn", "mn-MN", "zh", "zh-CN", "zh-HK", "zh-TW"
])

export interface DateLibOptions {
  readonly locale: CalendarLocale
  readonly weekStartsOn?: number | undefined
  readonly firstWeekContainsDate?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | undefined
  readonly timeZone?: string | undefined
  readonly numerals?: string | undefined
}

/** The part of react-day-picker's `DateLib` that formatters, labels and components get. */
export interface DateLib {
  readonly options: DateLibOptions
  readonly today: () => Date
  readonly newDate: (year: number, monthIndex: number, date: number) => Date
  readonly addDays: (date: Date, amount: number) => Date
  readonly addMonths: (date: Date, amount: number) => Date
  readonly addWeeks: (date: Date, amount: number) => Date
  readonly addYears: (date: Date, amount: number) => Date
  readonly differenceInCalendarDays: (a: Date, b: Date) => number
  readonly differenceInCalendarMonths: (a: Date, b: Date) => number
  readonly eachMonthOfInterval: (interval: { start: Date; end: Date }) => Array<Date>
  readonly eachYearOfInterval: (interval: { start: Date; end: Date }) => Array<Date>
  readonly endOfBroadcastWeek: (date: Date) => Date
  readonly endOfISOWeek: (date: Date) => Date
  readonly endOfMonth: (date: Date) => Date
  readonly endOfWeek: (date: Date) => Date
  readonly endOfYear: (date: Date) => Date
  readonly format: (date: Date, pattern: string) => string
  readonly getISOWeek: (date: Date) => number
  readonly getMonth: (date: Date) => number
  readonly getYear: (date: Date) => number
  readonly getWeek: (date: Date) => number
  readonly isAfter: (a: Date, b: Date) => boolean
  readonly isBefore: (a: Date, b: Date) => boolean
  readonly isDate: (value: unknown) => value is Date
  readonly isSameDay: (a: Date, b: Date) => boolean
  readonly isSameMonth: (a: Date, b: Date) => boolean
  readonly isSameYear: (a: Date, b: Date) => boolean
  readonly max: (dates: ReadonlyArray<Date>) => Date
  readonly min: (dates: ReadonlyArray<Date>) => Date
  readonly setMonth: (date: Date, month: number) => Date
  readonly setYear: (date: Date, year: number) => Date
  readonly startOfBroadcastWeek: (date: Date) => Date
  readonly startOfDay: (date: Date) => Date
  readonly startOfISOWeek: (date: Date) => Date
  readonly startOfMonth: (date: Date) => Date
  readonly startOfWeek: (date: Date) => Date
  readonly startOfYear: (date: Date) => Date
  readonly getDigitMap: () => Record<string, string>
  readonly replaceDigits: (input: string) => string
  readonly formatNumber: (value: number | string) => string
  readonly getMonthYearOrder: () => "month-first" | "year-first"
  readonly formatMonthYear: (date: Date) => string
}

const makeLib = (
  locale: CalendarLocale | undefined,
  weekStartsOn: number | undefined,
  firstWeekContainsDate: DateLibOptions["firstWeekContainsDate"],
  timeZone: string | undefined,
  numerals: string | undefined
): DateLib => {
  const merged = { ...defaultLocale, ...locale } as CalendarLocale
  const options: DateLibOptions = {
    locale: merged,
    ...(weekStartsOn === undefined ? {} : { weekStartsOn }),
    ...(firstWeekContainsDate === undefined ? {} : { firstWeekContainsDate }),
    ...(timeZone === undefined ? {} : { timeZone }),
    ...(numerals === undefined ? {} : { numerals })
  }
  const dfOptions = {
    locale: merged,
    ...(weekStartsOn === undefined ? {} : { weekStartsOn: weekStartsOn as 0 }),
    ...(firstWeekContainsDate === undefined ? {} : { firstWeekContainsDate })
  }
  const effectiveWeekStart = weekStartsOn ?? merged.options?.weekStartsOn ?? 0
  let digitMap: Record<string, string> | undefined
  const getDigitMap = () => {
    if (digitMap === undefined) {
      const formatter = new Intl.NumberFormat("en-US", { numberingSystem: numerals ?? "latn" })
      digitMap = {}
      for (let i = 0; i < 10; i++) digitMap[String(i)] = formatter.format(i)
    }
    return digitMap
  }
  const replaceDigits = (input: string) => {
    const map = getDigitMap()
    return input.replace(/\d/g, (digit) => map[digit] || digit)
  }
  const format = (date: Date, pattern: string) => {
    const formatted = dfFormat(date, pattern, dfOptions as never)
    return numerals !== undefined && numerals !== "latn" ? replaceDigits(formatted) : formatted
  }
  const endOfDay = (date: Date) => {
    const end = startOfDay(date)
    end.setHours(23, 59, 59, 999)
    return end
  }
  const getMonthYearOrder = () => (merged.code !== undefined && YEAR_FIRST.has(merged.code) ? "year-first" as const : "month-first" as const)
  const formatMonthYear = (date: Date) => {
    if (merged.code !== undefined && YEAR_FIRST.has(merged.code)) {
      try {
        return new Intl.DateTimeFormat(merged.code, {
          month: "long",
          year: "numeric",
          ...(timeZone === undefined ? {} : { timeZone }),
          ...(numerals === undefined ? {} : { numberingSystem: numerals })
        } as Intl.DateTimeFormatOptions).format(date)
      } catch {
        // Falls back to date-fns below.
      }
    }
    return format(date, getMonthYearOrder() === "year-first" ? "y LLLL" : "LLLL y")
  }
  const startOfYear = (date: Date) => mk(date, date.getFullYear(), 0, 1)
  const weekNumber = (date: Date) => getWeek(date, dfOptions as never)
  return {
    options,
    today: () => (timeZone === undefined ? new Date() : new TZDate(Date.now(), timeZone)),
    newDate: (year, monthIndex, date) =>
      timeZone === undefined ? new Date(year, monthIndex, date) : new TZDate(year, monthIndex, date, timeZone),
    addDays,
    addMonths,
    addWeeks: (date, amount) => addDays(date, amount * 7),
    addYears,
    differenceInCalendarDays: diffDays,
    differenceInCalendarMonths: diffMonths,
    eachMonthOfInterval: ({ start, end }) => {
      const months: Array<Date> = []
      for (let month = startOfMonth(start); month <= end; month = addMonths(month, 1)) months.push(month)
      return months
    },
    eachYearOfInterval: ({ start, end }) => {
      const years: Array<Date> = []
      for (let year = startOfYear(start); year <= end; year = mk(year, year.getFullYear() + 1, 0, 1)) years.push(year)
      return years
    },
    endOfBroadcastWeek: (date) => endOfDay(endOfBroadcastWeek(date)),
    endOfISOWeek: (date) => endOfDay(endOfWeek(date, 1)),
    endOfMonth: (date) => endOfDay(endOfMonth(date)),
    endOfWeek: (date) => endOfDay(endOfWeek(date, effectiveWeekStart)),
    endOfYear: (date) => endOfDay(mk(date, date.getFullYear(), 11, 31)),
    format,
    getISOWeek: (date) => getISOWeek(date),
    getMonth: (date) => date.getMonth(),
    getYear: (date) => date.getFullYear(),
    getWeek: weekNumber,
    isAfter: (a, b) => +a > +b,
    isBefore: (a, b) => +a < +b,
    isDate: (value): value is Date => value instanceof Date,
    isSameDay,
    isSameMonth,
    isSameYear: (a, b) => a.getFullYear() === b.getFullYear(),
    max: (dates) => new Date(Math.max(...dates.map((d) => +d))),
    min: (dates) => new Date(Math.min(...dates.map((d) => +d))),
    setMonth: (date, month) => {
      const target = mk(date, date.getFullYear(), month, 1)
      const last = mk(date, target.getFullYear(), month + 1, 0).getDate()
      const result = new Date(+date)
      return mk(result instanceof Date ? date : date, date.getFullYear(), month, Math.min(date.getDate(), last))
    },
    setYear: (date, year) => {
      const last = mk(date, year, date.getMonth() + 1, 0).getDate()
      return mk(date, year, date.getMonth(), Math.min(date.getDate(), last))
    },
    startOfBroadcastWeek,
    startOfDay,
    startOfISOWeek: (date) => startOfWeek(date, 1),
    startOfMonth,
    startOfWeek: (date) => startOfWeek(date, effectiveWeekStart),
    startOfYear,
    getDigitMap,
    replaceDigits,
    formatNumber: (value) => replaceDigits(value.toString()),
    getMonthYearOrder,
    formatMonthYear
  }
}

export interface DayModifiers {
  readonly [name: string]: boolean | undefined
}

/** react-day-picker's default formatters (the `formatters` prop replaces any of them). */
export interface CalendarFormatters {
  readonly formatCaption: (month: Date, options: DateLibOptions, dateLib: DateLib) => string
  readonly formatDay: (date: Date, options: DateLibOptions, dateLib: DateLib) => string
  readonly formatMonthDropdown: (month: Date, dateLib: DateLib) => string
  readonly formatWeekNumber: (weekNumber: number, dateLib: DateLib) => string
  readonly formatWeekNumberHeader: () => string
  readonly formatWeekdayName: (weekday: Date, options: DateLibOptions, dateLib: DateLib) => string
  readonly formatYearDropdown: (year: Date, dateLib: DateLib) => string
  /** Deprecated alias of `formatCaption`. */
  readonly formatMonthCaption?: CalendarFormatters["formatCaption"]
  /** Deprecated alias of `formatYearDropdown`. */
  readonly formatYearCaption?: CalendarFormatters["formatYearDropdown"]
}

const defaultFormatters: CalendarFormatters = {
  formatCaption: (month, _options, dateLib) => dateLib.formatMonthYear(month),
  formatDay: (date, _options, dateLib) => dateLib.format(date, "d"),
  formatMonthDropdown: (month, dateLib) => dateLib.format(month, "LLLL"),
  formatWeekNumber: (weekNumber, dateLib) =>
    weekNumber < 10
      ? dateLib.formatNumber(`0${weekNumber.toLocaleString()}`)
      : dateLib.formatNumber(`${weekNumber.toLocaleString()}`),
  formatWeekNumberHeader: () => "",
  formatWeekdayName: (weekday, _options, dateLib) => dateLib.format(weekday, "cccccc"),
  formatYearDropdown: (year, dateLib) => dateLib.format(year, "yyyy")
}

const resolveFormatters = (custom: Partial<CalendarFormatters> | undefined): CalendarFormatters => {
  const merged = { ...custom }
  if (merged.formatMonthCaption && !merged.formatCaption) merged.formatCaption = merged.formatMonthCaption
  if (merged.formatYearCaption && !merged.formatYearDropdown) merged.formatYearDropdown = merged.formatYearCaption
  return { ...defaultFormatters, ...merged }
}

/** react-day-picker's labels (the `labels` prop, or the locale's `labels`, replaces any of them). */
export interface CalendarLabels {
  readonly labelDayButton: (date: Date, modifiers: DayModifiers, options: DateLibOptions, dateLib: DateLib) => string
  readonly labelGridcell: (date: Date, modifiers: DayModifiers | undefined, options: DateLibOptions, dateLib: DateLib) => string
  readonly labelGrid: (date: Date, options: DateLibOptions, dateLib: DateLib) => string
  readonly labelMonthDropdown: (options?: DateLibOptions) => string
  readonly labelNav: () => string
  readonly labelNext: (month: Date | undefined, options?: DateLibOptions) => string
  readonly labelPrevious: (month: Date | undefined) => string
  readonly labelWeekday: (date: Date, options: DateLibOptions, dateLib: DateLib) => string
  readonly labelWeekNumber: (weekNumber: number, options?: unknown) => string
  readonly labelWeekNumberHeader: (options?: DateLibOptions) => string
  readonly labelYearDropdown: (options?: DateLibOptions) => string
}

const defaultLabels: CalendarLabels = {
  labelDayButton: (date, modifiers, _options, dateLib) => {
    let label = dateLib.format(date, "PPPP")
    if (modifiers.today) label = `Today, ${label}`
    if (modifiers.selected) label = `${label}, selected`
    return label
  },
  labelGridcell: (date, modifiers, _options, dateLib) => {
    let label = dateLib.format(date, "PPPP")
    if (modifiers?.today) label = `Today, ${label}`
    return label
  },
  labelGrid: (date, _options, dateLib) => dateLib.formatMonthYear(date),
  labelMonthDropdown: () => "Choose the Month",
  labelNav: () => "Navigation bar",
  labelNext: () => "Go to the Next Month",
  labelPrevious: () => "Go to the Previous Month",
  labelWeekday: (date, _options, dateLib) => dateLib.format(date, "cccc"),
  labelWeekNumber: (weekNumber) => `Week ${weekNumber}`,
  labelWeekNumberHeader: () => "Week Number",
  labelYearDropdown: () => "Choose the Year"
}

const LABEL_NAMES = Object.keys(defaultLabels) as Array<keyof CalendarLabels>

/** `getLabels`: a custom label, else the locale's (a string or a function), else the default. */
const resolveLabels = (custom: Partial<CalendarLabels> | undefined, locale: CalendarLocale): CalendarLabels => {
  const own = (locale.labels ?? {}) as Record<string, unknown>
  const labels: Record<string, unknown> = { ...defaultLabels, ...(custom ?? {}) }
  for (const name of LABEL_NAMES) {
    const customLabel = (custom as Record<string, unknown> | undefined)?.[name]
    const localeLabel = own[name]
    labels[name] = customLabel
      ? customLabel
      : localeLabel
      ? typeof localeLabel === "function" ? localeLabel : () => localeLabel
      : defaultLabels[name]
  }
  return labels as unknown as CalendarLabels
}

const parseIso = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number)
  return [y!, m! - 1, d!] as const
}

// -----------------------------------------------------------------------------
// Matchers and ranges
// -----------------------------------------------------------------------------

const isDate = (value: unknown): value is Date => value instanceof Date
const isRange = (value: unknown): value is DateRange =>
  typeof value === "object" && value !== null && !isDate(value) && !Array.isArray(value) && ("from" in value || "to" in value)

const rangeIncludes = (range: DateRange, date: Date, excludeEnds = false) => {
  let { from, to } = range
  if (from && to) {
    if (diffDays(to, from) < 0) [from, to] = [to, from]
    const inRange = diffDays(date, from) >= (excludeEnds ? 1 : 0) && diffDays(to, date) >= (excludeEnds ? 1 : 0)
    return inRange
  }
  if (!excludeEnds && to) return isSameDay(to, date)
  if (!excludeEnds && from) return isSameDay(from, date)
  return false
}

const matches = (date: Date, matchers: Matcher | ReadonlyArray<Matcher>): boolean => {
  const list: ReadonlyArray<Matcher> = Array.isArray(matchers) && !(matchers as ReadonlyArray<unknown>).every(isDate)
    ? (matchers as ReadonlyArray<Matcher>)
    : [matchers as Matcher]
  return list.some((matcher) => {
    if (typeof matcher === "boolean") return matcher
    if (isDate(matcher)) return isSameDay(date, matcher)
    if (Array.isArray(matcher) && matcher.every(isDate)) return (matcher as ReadonlyArray<Date>).some((d) => isSameDay(date, d))
    if (isRange(matcher)) return rangeIncludes(matcher, date)
    if (typeof matcher === "function") return matcher(date)
    if (typeof matcher === "object" && matcher !== null) {
      const m = matcher as { before?: Date; after?: Date; dayOfWeek?: number | ReadonlyArray<number> }
      if (m.dayOfWeek !== undefined) {
        return Array.isArray(m.dayOfWeek) ? (m.dayOfWeek as ReadonlyArray<number>).includes(date.getDay()) : m.dayOfWeek === date.getDay()
      }
      if (m.before && m.after) {
        const isDayBefore = diffDays(m.before, date) > 0
        const isDayAfter = diffDays(m.after, date) < 0
        return diffDays(m.before, m.after) > 0 ? isDayAfter && isDayBefore : isDayBefore || isDayAfter
      }
      if (m.after) return diffDays(date, m.after) > 0
      if (m.before) return diffDays(m.before, date) > 0
    }
    return false
  })
}

/** `convertMatchersToTimeZone`: the dates a matcher holds, read in the zone. */
const convertMatcher = (matcher: Matcher, timeZone: string): Matcher => {
  if (typeof matcher === "boolean" || typeof matcher === "function") return matcher
  if (isDate(matcher)) return toZone(matcher, timeZone)
  if (Array.isArray(matcher)) return (matcher as ReadonlyArray<unknown>).map((value) => (isDate(value) ? toZone(value, timeZone) : value)) as never
  if (isRange(matcher)) {
    return { ...matcher, from: matcher.from ? toZone(matcher.from, timeZone) : matcher.from, to: matcher.to ? toZone(matcher.to, timeZone) : matcher.to }
  }
  const m = matcher as { before?: Date; after?: Date }
  if (m.before && m.after) return { before: toZone(m.before, timeZone), after: toZone(m.after, timeZone) }
  if (m.after) return { after: toZone(m.after, timeZone) }
  if (m.before) return { before: toZone(m.before, timeZone) }
  return matcher
}
const convertMatchers = (
  matchers: Matcher | ReadonlyArray<Matcher> | undefined,
  timeZone: string | undefined
): Matcher | ReadonlyArray<Matcher> | undefined => {
  if (!matchers || timeZone === undefined) return matchers
  if (Array.isArray(matchers) && !(matchers as ReadonlyArray<unknown>).every(isDate)) {
    return (matchers as ReadonlyArray<Matcher>).map((matcher) => convertMatcher(matcher, timeZone))
  }
  return convertMatcher(matchers as Matcher, timeZone)
}

const addToRange = (date: Date, initial: DateRange | undefined, min = 0, max = 0, required = false): DateRange | undefined => {
  const { from, to } = initial ?? {}
  let range: DateRange | undefined
  if (!from && !to) {
    range = { from: date, to: min > 0 ? undefined : date }
  } else if (from && !to) {
    if (isSameDay(from, date)) {
      range = min === 0 ? { from, to: date } : required ? { from, to: undefined } : undefined
    } else if (date < from) {
      range = { from: date, to: from }
    } else {
      range = { from, to: date }
    }
  } else if (from && to) {
    if (isSameDay(from, date) && isSameDay(to, date)) {
      range = required ? { from, to } : undefined
    } else if (isSameDay(from, date)) {
      range = { from, to: min > 0 ? undefined : date }
    } else if (isSameDay(to, date)) {
      range = { from: date, to: min > 0 ? undefined : date }
    } else if (date < from) {
      range = { from: date, to }
    } else if (date > from) {
      range = { from, to: date }
    } else {
      throw new Error("Invalid range")
    }
  }
  if (range?.from && range?.to) {
    const diff = diffDays(range.to, range.from)
    if (max > 0 && diff > max) range = { from: date, to: undefined }
    else if (min > 1 && diff < min) range = { from: date, to: undefined }
  }
  return range
}

// -----------------------------------------------------------------------------
// The calendar grid, as react-day-picker computes it
// -----------------------------------------------------------------------------

/** react-day-picker's `CalendarDay`. */
export interface CalendarDay {
  readonly date: Date
  readonly displayMonth: Date
  readonly outside: boolean
  readonly isoDate: string
  readonly displayMonthId: string
  readonly dateMonthId: string
  /** The same date shown in the same month's grid (what `isEqualTo` compares), as latin digits. */
  readonly key: string
  readonly isEqualTo: (day: CalendarDay) => boolean
}

/** react-day-picker's `CalendarWeek`. */
export interface CalendarWeek {
  readonly weekNumber: number
  readonly days: ReadonlyArray<CalendarDay>
}

/** react-day-picker's `CalendarMonth`. */
export interface CalendarMonth {
  readonly date: Date
  readonly weeks: ReadonlyArray<CalendarWeek>
}

type CaptionLayout = "label" | "dropdown" | "dropdown-months" | "dropdown-years"
type NavLayout = "around" | "after"

interface Config {
  readonly mode: "single" | "multiple" | "range" | undefined
  readonly numberOfMonths: number
  readonly showOutsideDays: boolean
  readonly today: Date
  readonly disabled: Matcher | ReadonlyArray<Matcher> | undefined
  readonly hidden: Matcher | ReadonlyArray<Matcher> | undefined
  readonly modifiers: Readonly<Record<string, Matcher | ReadonlyArray<Matcher>>> | undefined
  readonly startMonth: Date | undefined
  readonly endMonth: Date | undefined
  readonly month: Date | undefined
  readonly defaultMonth: Date | undefined
  /** The first day of the week the grid uses: Monday with `ISOWeek` or `broadcastCalendar`, else the prop or the locale's. */
  readonly weekStartsOn: number
  readonly ISOWeek: boolean
  readonly broadcastCalendar: boolean
  readonly timeZone: string | undefined
  readonly lib: DateLib
  readonly captionLayout: CaptionLayout | undefined
  readonly navLayout: NavLayout | undefined
  readonly disableNavigation: boolean
  readonly pagedNavigation: boolean
  readonly reverseMonths: boolean
  readonly fixedWeeks: boolean
  readonly required: boolean
  readonly min: number | undefined
  readonly max: number | undefined
  readonly controlled: boolean
  readonly selected: unknown
}

const makeDay = (lib: DateLib, date: Date, displayMonth: Date): CalendarDay => {
  const day: CalendarDay = {
    date,
    displayMonth,
    outside: !isSameMonth(date, displayMonth),
    isoDate: lib.format(date, "yyyy-MM-dd"),
    displayMonthId: lib.format(displayMonth, "yyyy-MM"),
    dateMonthId: lib.format(date, "yyyy-MM"),
    key: `${isoOf(date)}_${monthIdOf(displayMonth)}`,
    isEqualTo: (other) => isSameDay(other.date, date) && isSameMonth(other.displayMonth, displayMonth)
  }
  return day
}

/** `getNavMonths`: a year dropdown with no bounds spans the 100 years up to the end of today's year. */
const navBounds = (config: Config): [Date | undefined, Date | undefined] => {
  const hasYearDropdown = config.captionLayout === "dropdown" || config.captionLayout === "dropdown-years"
  let start = config.startMonth ? startOfMonth(config.startMonth) : undefined
  let end = config.endMonth ? endOfMonth(config.endMonth) : undefined
  if (start === undefined && hasYearDropdown) start = mk(config.today, config.today.getFullYear() - 100, 0, 1)
  if (end === undefined && hasYearDropdown) end = mk(config.today, config.today.getFullYear(), 11, 31)
  return [start ? startOfDay(start) : undefined, end ? startOfDay(end) : undefined]
}

const initialMonthOf = (config: Config): Date => {
  const [navStart, navEnd] = navBounds(config)
  let initial = config.month ?? config.defaultMonth ?? config.today
  if (navEnd && diffMonths(navEnd, initial) < config.numberOfMonths - 1) initial = addMonths(navEnd, -(config.numberOfMonths - 1))
  if (navStart && diffMonths(initial, navStart) < 0) initial = navStart
  return startOfMonth(initial)
}

const startOfGridWeek = (config: Config, date: Date) =>
  config.broadcastCalendar ? startOfBroadcastWeek(date) : startOfWeek(date, config.weekStartsOn)
const endOfGridWeek = (config: Config, date: Date) =>
  config.broadcastCalendar ? endOfBroadcastWeek(date) : endOfWeek(date, config.weekStartsOn)

const buildMonths = (config: Config, firstMonth: Date): ReadonlyArray<CalendarMonth> => {
  const [, navEnd] = navBounds(config)
  const months: Array<Date> = []
  for (let i = 0; i < config.numberOfMonths; i++) {
    const month = addMonths(firstMonth, i)
    if (navEnd && month > navEnd) break
    months.push(month)
  }
  const constraintWeekEnd = config.endMonth ? endOfGridWeek(config, endOfMonth(config.endMonth)) : undefined
  const gridDays = config.broadcastCalendar ? 35 : 42
  const grids = months.map((month): CalendarMonth => {
    const first = startOfGridWeek(config, month)
    let last = config.broadcastCalendar ? endOfBroadcastWeek(month) : endOfWeek(endOfMonth(month), config.weekStartsOn)
    if (constraintWeekEnd && last > constraintWeekEnd) last = constraintWeekEnd
    const dates: Array<Date> = []
    for (let i = 0, n = diffDays(last, first); i <= n; i++) dates.push(addDays(first, i))
    if (config.fixedWeeks && dates.length < gridDays) {
      for (let i = dates.length; i < gridDays; i++) dates.push(addDays(first, i))
    }
    const weeks: Array<CalendarWeek> = []
    for (let i = 0; i < dates.length; i += 7) {
      const days = dates.slice(i, i + 7).map((date) => makeDay(config.lib, date, month))
      weeks.push({ weekNumber: weekNumberOf(config, dates[i]!), days })
    }
    return { date: month, weeks }
  })
  return config.reverseMonths ? grids.reverse() : grids
}

/** `getISOWeek` with `ISOWeek`, else the locale's `getWeek`. */
const weekNumberOf = (config: Config, date: Date): number =>
  config.ISOWeek ? getISOWeek(date) : config.lib.getWeek(date)

/** `createGetModifiers`: the flags of a day, then the custom `modifiers` (in the order they first matched a day). */
const createGetModifiers = (config: Config, days: ReadonlyArray<CalendarDay>) => {
  const [navStart, navEnd] = navBounds(config)
  const computedNavStart = navStart && startOfMonth(navStart)
  const computedNavEnd = navEnd && endOfMonth(navEnd)
  const internal = { disabled: new Set<string>(), hidden: new Set<string>(), outside: new Set<string>(), today: new Set<string>() }
  const custom = new Map<string, Set<string>>()
  for (const day of days) {
    const { date, displayMonth } = day
    const isOutside = !isSameMonth(date, displayMonth)
    const isBeforeNavStart = computedNavStart !== undefined && date < computedNavStart
    const isAfterNavEnd = computedNavEnd !== undefined && date > computedNavEnd
    const isDisabled = config.disabled !== undefined && matches(date, config.disabled)
    const isHidden = (config.hidden !== undefined && matches(date, config.hidden)) || isBeforeNavStart || isAfterNavEnd ||
      // Broadcast calendar shows outside days by default.
      (!config.broadcastCalendar && !config.showOutsideDays && isOutside) ||
      (config.broadcastCalendar && config.showOutsideDays === false && isOutside)
    if (isOutside) internal.outside.add(day.key)
    if (isDisabled) internal.disabled.add(day.key)
    if (isHidden) internal.hidden.add(day.key)
    if (isSameDay(date, config.today)) internal.today.add(day.key)
    if (config.modifiers) {
      for (const name of Object.keys(config.modifiers)) {
        const value = config.modifiers[name]
        if (!(value ? matches(date, value) : false)) continue
        const set = custom.get(name)
        if (set) set.add(day.key)
        else custom.set(name, new Set([day.key]))
      }
    }
  }
  return (day: CalendarDay): Record<string, boolean | undefined> => {
    const modifiers: Record<string, boolean | undefined> = {
      focused: false,
      disabled: internal.disabled.has(day.key),
      hidden: internal.hidden.has(day.key),
      outside: internal.outside.has(day.key),
      today: internal.today.has(day.key)
    }
    for (const [name, keys] of custom) modifiers[name] = keys.has(day.key)
    return modifiers
  }
}

type GetModifiers = ReturnType<typeof createGetModifiers>

const isSelectedOn = (config: Config, value: unknown, date: Date): boolean => {
  switch (config.mode) {
    case "single":
      return value instanceof Date ? isSameDay(value, date) : false
    case "multiple":
      return Array.isArray(value) ? (value as ReadonlyArray<Date>).some((d) => isSameDay(d, date)) : false
    case "range":
      return isRange(value) ? rangeIncludes(value, date, false) : false
    default:
      return false
  }
}

/** The day that takes the tab stop, as `calculateFocusTarget`. */
const focusTargetOf = (
  config: Config,
  days: ReadonlyArray<CalendarDay>,
  getModifiers: GetModifiers,
  selected: unknown,
  lastFocused: string | null
): CalendarDay | undefined => {
  let target: CalendarDay | undefined
  let priority = -1
  const focusable = (m: Record<string, boolean | undefined>) => !m.disabled && !m.hidden && !m.outside
  for (const day of days) {
    const mods = getModifiers(day)
    if (!focusable(mods)) continue
    if (lastFocused !== null && day.key === lastFocused && priority < 2) {
      target = day
      priority = 2
    } else if (isSelectedOn(config, selected, day.date) && priority < 1) {
      target = day
      priority = 1
    } else if (mods.today && priority < 0) {
      target = day
      priority = 0
    }
  }
  return target ?? days.find((day) => focusable(getModifiers(day)))
}

type MoveBy = "day" | "week" | "month" | "year" | "startOfWeek" | "endOfWeek"

const nextFocusOf = (config: Config, moveBy: MoveBy, dir: "before" | "after", from: CalendarDay, attempt = 0): CalendarDay | undefined => {
  if (attempt > 365) return undefined
  const [navStart, navEnd] = navBounds(config)
  const sign = dir === "after" ? 1 : -1
  let date: Date
  switch (moveBy) {
    case "day":
      date = addDays(from.date, sign)
      break
    case "week":
      date = addDays(from.date, 7 * sign)
      break
    case "month":
      date = addMonths(from.date, sign)
      break
    case "year":
      date = addYears(from.date, sign)
      break
    case "startOfWeek":
      date = startOfGridWeek(config, from.date)
      break
    default:
      date = endOfGridWeek(config, from.date)
  }
  if (dir === "before" && navStart && date < navStart) date = navStart
  else if (dir === "after" && navEnd && date > navEnd) date = navEnd
  const isDisabled = config.disabled !== undefined && matches(date, config.disabled)
  const isHidden = config.hidden !== undefined && matches(date, config.hidden)
  const day = makeDay(config.lib, date, date)
  return !isDisabled && !isHidden ? day : nextFocusOf(config, moveBy, dir, day, attempt + 1)
}

const previousMonthOf = (config: Config, first: Date): Date | undefined => {
  if (config.disableNavigation) return undefined
  const [navStart] = navBounds(config)
  const offset = config.pagedNavigation ? config.numberOfMonths : 1
  const month = startOfMonth(first)
  if (!navStart) return addMonths(month, -offset)
  return diffMonths(month, navStart) <= 0 ? undefined : addMonths(month, -offset)
}

const nextMonthOf = (config: Config, first: Date): Date | undefined => {
  if (config.disableNavigation) return undefined
  const [, navEnd] = navBounds(config)
  const offset = config.pagedNavigation ? config.numberOfMonths : 1
  const month = startOfMonth(first)
  if (!navEnd) return addMonths(month, offset)
  return diffMonths(navEnd, first) < config.numberOfMonths ? undefined : addMonths(month, offset)
}

const clampMonth = (config: Config, date: Date): Date => {
  const [navStart, navEnd] = navBounds(config)
  let month = startOfMonth(date)
  if (navStart && month < startOfMonth(navStart)) month = startOfMonth(navStart)
  if (navEnd && month > startOfMonth(navEnd)) month = startOfMonth(navEnd)
  return month
}

// -----------------------------------------------------------------------------
// State
// -----------------------------------------------------------------------------

const ModifierFlags = Schema.Record(Schema.String, Schema.Union([Schema.Boolean, Schema.Undefined]))

const CalendarMessage = UiSchema.TaggedEnum({
  ClickedPrevious: {},
  ClickedNext: {},
  ClickedDay: { key: Schema.String, disabled: Schema.Boolean, modifiers: ModifierFlags, event: Schema.Any },
  FocusedDay: { key: Schema.String, modifiers: ModifierFlags },
  BlurredDay: { key: Schema.String, modifiers: ModifierFlags },
  EnteredDay: { key: Schema.String, modifiers: ModifierFlags, event: Schema.Any },
  LeftDay: { key: Schema.String, modifiers: ModifierFlags, event: Schema.Any },
  PressedKey: { key: Schema.String, shift: Schema.Boolean, day: Schema.String, modifiers: ModifierFlags, event: Schema.Any },
  /** A month or year dropdown: `time` is the month it sits in, `value` the chosen month (0-11) or year. */
  ChangedMonth: { time: Schema.Number, value: Schema.Number },
  ChangedYear: { time: Schema.Number, value: Schema.Number }
})

export const CalendarEvents = UiSchema.TaggedEnum({
  Selected: { value: Schema.Any, date: Schema.Any, modifiers: Schema.Any, event: Schema.Any },
  MonthChanged: { month: Schema.Any },
  PreviousClicked: { month: Schema.Any },
  NextClicked: { month: Schema.Any },
  DayClicked: { date: Schema.Any, modifiers: Schema.Any, event: Schema.Any },
  DayFocused: { date: Schema.Any, modifiers: Schema.Any },
  DayBlurred: { date: Schema.Any, modifiers: Schema.Any },
  DayKeyDown: { date: Schema.Any, modifiers: Schema.Any, event: Schema.Any },
  DayMouseEnter: { date: Schema.Any, modifiers: Schema.Any, event: Schema.Any },
  DayMouseLeave: { date: Schema.Any, modifiers: Schema.Any, event: Schema.Any }
})

const MODES = Schema.Literals(["single", "multiple", "range"])

const CalendarProps = Schema.Struct({
  mode: Schema.optional(MODES),
  selected: Schema.optional(Schema.Any),
  /** `onSelect` was given: the caller owns `selected`. */
  controlled: Schema.Boolean,
  month: Schema.optional(Schema.Any),
  defaultMonth: Schema.optional(Schema.Any),
  numberOfMonths: Schema.Number,
  showOutsideDays: Schema.Boolean,
  today: Schema.Any,
  disabled: Schema.optional(Schema.Any),
  hidden: Schema.optional(Schema.Any),
  modifiers: Schema.optional(Schema.Any),
  modifiersClassNames: Schema.optional(Schema.Any),
  modifiersStyles: Schema.optional(Schema.Any),
  startMonth: Schema.optional(Schema.Any),
  endMonth: Schema.optional(Schema.Any),
  weekStartsOn: Schema.optional(Schema.Number),
  firstWeekContainsDate: Schema.optional(Schema.Number),
  ISOWeek: Schema.Boolean,
  broadcastCalendar: Schema.Boolean,
  timeZone: Schema.optional(Schema.String),
  numerals: Schema.optional(Schema.String),
  showWeekNumber: Schema.Boolean,
  locale: Schema.optional(Schema.Any),
  lang: Schema.optional(Schema.String),
  dir: Schema.optional(Schema.Literals(["ltr", "rtl"])),
  captionLayout: Schema.optional(Schema.Literals(["label", "dropdown", "dropdown-months", "dropdown-years"])),
  navLayout: Schema.optional(Schema.Literals(["around", "after"])),
  hideNavigation: Schema.Boolean,
  hideWeekdays: Schema.Boolean,
  disableNavigation: Schema.Boolean,
  pagedNavigation: Schema.Boolean,
  reverseMonths: Schema.Boolean,
  reverseYears: Schema.Boolean,
  animate: Schema.Boolean,
  /** Text, or a function that draws the footer from the component's `h`. */
  footer: Schema.optional(Schema.Any),
  fixedWeeks: Schema.Boolean,
  required: Schema.optional(Schema.Boolean),
  min: Schema.optional(Schema.Number),
  max: Schema.optional(Schema.Number),
  autoFocus: Schema.Boolean,
  id: Schema.optional(Schema.String),
  className: Schema.optional(Schema.String),
  classNames: Schema.optional(Schema.Any),
  style: Schema.optional(Schema.Any),
  styles: Schema.optional(Schema.Any),
  components: Schema.optional(Schema.Any),
  formatters: Schema.optional(Schema.Any),
  labels: Schema.optional(Schema.Any),
  /** Which `onDay*` callbacks were given: `onDayClick` makes the days buttons, the other three add listeners. */
  hasDayClick: Schema.Boolean,
  hasDayKeyDown: Schema.Boolean,
  hasDayMouseEnter: Schema.Boolean,
  hasDayMouseLeave: Schema.Boolean
})

/** `toTimeZone` on the dates of a selection. */
const zonedSelection = (mode: Config["mode"], value: unknown, timeZone: string | undefined): unknown => {
  if (timeZone === undefined || value === undefined || value === null) return value
  if (mode === "single" && value instanceof Date) return toZone(value, timeZone)
  if (mode === "multiple" && Array.isArray(value)) return (value as ReadonlyArray<Date>).map((date) => toZone(date, timeZone))
  if (mode === "range" && isRange(value)) {
    return { from: value.from ? toZone(value.from, timeZone) : value.from, to: value.to ? toZone(value.to, timeZone) : value.to }
  }
  return value
}

const configOf = (props: typeof CalendarProps.Type): Config => {
  const timeZone = props.timeZone
  const zoned = (date: unknown): Date | undefined =>
    date === undefined ? undefined : timeZone === undefined ? (date as Date) : toZone(date as Date, timeZone)
  const broadcastCalendar = props.broadcastCalendar
  const lib = makeLib(
    props.locale as CalendarLocale | undefined,
    broadcastCalendar ? 1 : props.weekStartsOn,
    props.firstWeekContainsDate as DateLibOptions["firstWeekContainsDate"],
    timeZone,
    props.numerals
  )
  let modifiers: Config["modifiers"]
  if (props.modifiers) {
    const converted: Record<string, Matcher | ReadonlyArray<Matcher>> = {}
    for (const name of Object.keys(props.modifiers)) {
      converted[name] = convertMatchers((props.modifiers as Record<string, Matcher>)[name], timeZone) as Matcher
    }
    modifiers = converted
  }
  return {
    lib,
    ISOWeek: props.ISOWeek,
    broadcastCalendar,
    timeZone,
    captionLayout: props.captionLayout,
    navLayout: props.navLayout,
    disableNavigation: props.disableNavigation,
    pagedNavigation: props.pagedNavigation,
    reverseMonths: props.reverseMonths,
    mode: props.mode,
    numberOfMonths: props.numberOfMonths,
    showOutsideDays: props.showOutsideDays,
    today: startOfDay(zoned(props.today)!),
    disabled: convertMatchers(props.disabled as Config["disabled"], timeZone),
    hidden: convertMatchers(props.hidden as Config["hidden"], timeZone),
    modifiers,
    startMonth: zoned(props.startMonth),
    endMonth: zoned(props.endMonth),
    month: zoned(props.month),
    defaultMonth: zoned(props.defaultMonth),
    weekStartsOn: broadcastCalendar || props.ISOWeek ? 1 : props.weekStartsOn ?? lib.options.locale.options?.weekStartsOn ?? 0,
    fixedWeeks: props.fixedWeeks,
    required: props.required === true,
    min: props.min,
    max: props.max,
    controlled: props.controlled,
    selected: zonedSelection(props.mode, props.selected, timeZone)
  }
}

/** The first month shown, or the month the model holds, read in the zone. */
const firstMonthOf = (props: typeof CalendarProps.Type, modelMonth: number): Date =>
  props.month !== undefined
    ? initialMonthOf(configOf(props))
    : props.timeZone === undefined
    ? new Date(modelMonth)
    : new TZDate(modelMonth, props.timeZone)

const dayFromKey = (config: Config, key: string): CalendarDay => {
  const [iso, monthId] = key.split("_") as [string, string]
  const [y, m, d] = parseIso(iso)
  const [my, mm] = monthId.split("-").map(Number)
  return makeDay(config.lib, config.lib.newDate(y, m, d), config.lib.newDate(my!, mm! - 1, 1))
}

const NOTHING = Symbol("nothing")

/** What react-day-picker's `useSingle`, `useMulti` and `useRange` pick for a pressed day. */
const selectValue = (config: Config, current: unknown, date: Date): unknown => {
  switch (config.mode) {
    case "single": {
      const selected = current instanceof Date ? current : undefined
      if (!config.required && selected && isSameDay(date, selected)) return undefined
      return date
    }
    case "multiple": {
      const selected = Array.isArray(current) ? (current as ReadonlyArray<Date>) : undefined
      let dates = [...(selected ?? [])]
      if (selected?.some((d) => isSameDay(d, date))) {
        if (selected.length === config.min) return NOTHING
        if (config.required && selected.length === 1) return NOTHING
        dates = selected.filter((d) => !isSameDay(d, date))
      } else if (selected?.length === config.max) {
        dates = [date]
      } else {
        dates = [...dates, date]
      }
      return dates
    }
    case "range":
      return addToRange(date, isRange(current) ? current : undefined, config.min, config.max, config.required)
    default:
      return NOTHING
  }
}

const goToMonth = ($: any, state: any, month: Date) => {
  if ($.props.disableNavigation) return state
  const moved = $.props.month === undefined ? state.evolve({ month: month.getTime() }) : state
  return moved.emit(CalendarEvents.MonthChanged({ month }))
}

const stepMonth = ($: any, which: "previous" | "next") => {
  const config = configOf($.props)
  const first = firstMonthOf($.props, $.model.month)
  const target = which === "previous" ? previousMonthOf(config, first) : nextMonthOf(config, first)
  if (target === undefined) return $.model
  // react-day-picker: `goToMonth(target)`, then `onPrevClick(target)` / `onNextClick(target)`.
  const moved = goToMonth($, $.evolve({}), clampMonth(config, target))
  return moved.emit(which === "previous" ? CalendarEvents.PreviousClicked({ month: target }) : CalendarEvents.NextClicked({ month: target }))
}

const NAV_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", "PageUp", "PageDown", "Home", "End"])

const CalendarState = Html.component({
  name: "Calendar",
  props: CalendarProps,
  model: Schema.Struct({
    /** The first month shown, when the caller does not control `month`. */
    month: Schema.Number,
    /** The selection, when the caller gave no `onSelect`. */
    selected: Schema.optional(Schema.Any),
    /** react-day-picker's `focused`, as a day key. */
    focused: Schema.NullOr(Schema.String),
    lastFocused: Schema.NullOr(Schema.String)
  }),
  message: CalendarMessage,
  events: CalendarEvents
}).make({
  init: ($) => {
    const config = configOf($.props)
    const first = initialMonthOf(config)
    let focused: string | null = null
    if ($.props.autoFocus) {
      const days = buildMonths(config, first).flatMap((month) => month.weeks.flatMap((week) => week.days))
      focused = focusTargetOf(config, days, createGetModifiers(config, days), config.selected, null)?.key ?? null
    }
    return { month: first.getTime(), selected: $.props.selected, focused, lastFocused: null }
  },
  update: {
    ClickedPrevious: ($) => stepMonth($, "previous"),
    ClickedNext: ($) => stepMonth($, "next"),
    FocusedDay: ($, { key, modifiers }) =>
      $.evolve({ focused: key }).emit(CalendarEvents.DayFocused({ date: dayFromKey(configOf($.props), key).date, modifiers })),
    // A blur of a day the focus already left (a page change drops the old button
    // from the DOM while the next one is about to take focus) changes no state.
    // The callback hears it unless the day is no longer shown: React never gets
    // the blur of a button that left the DOM.
    BlurredDay: ($, { key, modifiers }) => {
      const config = configOf($.props)
      const shown = buildMonths(config, firstMonthOf($.props, $.model.month)).some((month) =>
        month.weeks.some((week) => week.days.some((day) => day.key === key))
      )
      const state = $.model.focused === key ? $.evolve({ lastFocused: $.model.focused, focused: null }) : $.evolve({})
      return shown ? state.emit(CalendarEvents.DayBlurred({ date: dayFromKey(config, key).date, modifiers })) : state
    },
    EnteredDay: ($, { key, modifiers, event }) =>
      $.emit(CalendarEvents.DayMouseEnter({ date: dayFromKey(configOf($.props), key).date, modifiers, event })),
    LeftDay: ($, { key, modifiers, event }) =>
      $.emit(CalendarEvents.DayMouseLeave({ date: dayFromKey(configOf($.props), key).date, modifiers, event })),
    ClickedDay: ($, { key, disabled, modifiers, event }) => {
      const next = $.evolve({ focused: key })
      if (disabled) return next
      const config = configOf($.props)
      const date = dayFromKey(config, key).date
      const current = config.controlled
        ? config.selected
        : zonedSelection(config.mode, $.model.selected, config.timeZone)
      const value = selectValue(config, current, date)
      const clicked = CalendarEvents.DayClicked({ date, modifiers, event })
      if (value === NOTHING) return config.mode === undefined ? next.emit(clicked) : next.emit(clicked)
      const withSelection = config.controlled ? next : next.evolve({ selected: value })
      return withSelection.emit(CalendarEvents.Selected({ value, date, modifiers, event }), clicked)
    },
    ChangedMonth: ($, { time, value }) => {
      const config = configOf($.props)
      const base = firstMonthOf($.props, time)
      const month = mk(base, base.getFullYear(), value, 1)
      return goToMonth($, $.evolve({}), clampMonth(config, month))
    },
    ChangedYear: ($, { time, value }) => {
      const config = configOf($.props)
      const base = firstMonthOf($.props, time)
      // date-fns `setYear` keeps the month and clamps the day: the first of a month never moves.
      const month = mk(base, value, base.getMonth(), 1)
      return goToMonth($, $.evolve({}), clampMonth(config, month))
    },
    PressedKey: ($, { key, shift, day, modifiers, event }) => {
      const config = configOf($.props)
      const pressed = dayFromKey(config, day)
      const notify = CalendarEvents.DayKeyDown({ date: pressed.date, modifiers, event })
      const map: Record<string, [MoveBy, "before" | "after"]> = {
        ArrowLeft: [shift ? "month" : "day", $.props.dir === "rtl" ? "after" : "before"],
        ArrowRight: [shift ? "month" : "day", $.props.dir === "rtl" ? "before" : "after"],
        ArrowDown: [shift ? "year" : "week", "after"],
        ArrowUp: [shift ? "year" : "week", "before"],
        PageUp: [shift ? "year" : "month", "before"],
        PageDown: [shift ? "year" : "month", "after"],
        Home: ["startOfWeek", "before"],
        End: ["endOfWeek", "after"]
      }
      const move = map[key]
      if (move === undefined || $.model.focused === null) return $.evolve({}).emit(notify)
      const next = nextFocusOf(config, move[0], move[1], dayFromKey(config, $.model.focused))
      if (next === undefined) return $.evolve({}).emit(notify)
      const first = firstMonthOf($.props, $.model.month)
      const months = buildMonths(config, first)
      const inCalendar = months.some((month) => month.weeks.some((week) => week.days.some((d) => d.key === next.key)))
      // `disableNavigation`: a day outside the shown months is not a move.
      if ($.props.disableNavigation && !inCalendar) return $.evolve({}).emit(notify)
      const focused = $.evolve({ focused: next.key })
      return (inCalendar ? focused : goToMonth($, focused, clampMonth(config, next.date))).emit(notify)
    }
  },
  view: (h, model) => view(h, model)
})

// -----------------------------------------------------------------------------
// react-day-picker's class names, with shadcn's map over them
// -----------------------------------------------------------------------------

const navButton = cn(
  buttonVariants({ variant: "outline" }),
  "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100"
)

const dayState = {
  selected:
    "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground",
  today: "bg-accent text-accent-foreground",
  outside: "text-muted-foreground opacity-50",
  disabled: "text-muted-foreground opacity-50",
  range_middle: "data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground"
}

const defaultClassNames: Record<string, string> = Object.fromEntries(
  [
    // UI
    "root", "chevron", "day", "day_button", "caption_label", "dropdowns", "dropdown", "dropdown_root", "footer",
    "month_grid", "month_caption", "months_dropdown", "month", "months", "nav", "button_next", "button_previous",
    "week", "weeks", "weekday", "weekdays", "week_number", "week_number_header", "years_dropdown",
    // DayFlag
    "disabled", "hidden", "outside", "focused", "today",
    // SelectionState
    "range_end", "range_middle", "range_start", "selected",
    // Animation
    "weeks_before_enter", "weeks_before_exit", "weeks_after_enter", "weeks_after_exit",
    "caption_after_enter", "caption_after_exit", "caption_before_enter", "caption_before_exit"
  ].map((name) => [name, `rdp-${name}`])
)

const ANIMATION_CLASSES = [
  "weeks_before_enter", "weeks_before_exit", "weeks_after_enter", "weeks_after_exit",
  "caption_after_enter", "caption_after_exit", "caption_before_enter", "caption_before_exit"
] as const

const shadcnClassNames: Record<string, string> = {
  months: "relative flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
  month: "space-y-4",
  month_caption: "flex justify-center pt-1 items-center",
  caption_label: "text-sm font-medium",
  nav: "absolute left-0 top-3.5 w-full space-x-1 flex items-center",
  button_previous: cn(navButton, "absolute left-1"),
  button_next: cn(navButton, "absolute right-1"),
  month_grid: "w-full border-collapse space-y-1",
  weekdays: "flex",
  weekday: "text-muted-foreground rounded-md w-9 font-normal text-[0.8rem]",
  week: "flex w-full mt-2",
  day: "h-9 w-9 text-center text-sm p-0 relative [&:has([data-selected=true])]:bg-accent first:[&:has([data-selected=true])]:rounded-l-md last:[&:has([data-selected=true])]:rounded-r-md focus-within:relative focus-within:z-20",
  day_button: cn(buttonVariants({ variant: "ghost" }), "h-9 w-9 p-0 font-normal data-[selected=true]:opacity-100"),
  hidden: "invisible"
}

// -----------------------------------------------------------------------------
// Parts: react-day-picker's components, as view functions
// -----------------------------------------------------------------------------

/** A handler the calendar attaches to a part: `render` puts it on the element with `.on`. */
export interface PartHandler {
  readonly event: string
  readonly handler: unknown
  readonly options?: { readonly preventDefault?: boolean | "always" | undefined } | undefined
}

/**
 * What a part that draws one element gets, as react-day-picker's components
 * get their props: the DOM attributes (`class`, `style` as CSS text, `role`,
 * `aria-*`, `data-*`, `tabindex`, `disabled`...), the calendar's handlers, and
 * the children already drawn. A part adds the fields its own props have.
 */
export interface PartProps {
  readonly key?: string | undefined
  readonly attrs: Readonly<Record<string, string | undefined>>
  readonly on: ReadonlyArray<PartHandler>
  readonly children: ReadonlyArray<unknown>
  /** A mount for the element (the root's month animation). */
  readonly mount?: unknown
  /** The controlled `value` of a `select`. */
  readonly value?: string | undefined
}

export interface DropdownOption {
  readonly value: number
  readonly label: string
  readonly disabled: boolean
}

export interface DayPartProps extends PartProps {
  readonly day: CalendarDay
  readonly modifiers: DayModifiers
}
export interface MonthPartProps extends PartProps {
  readonly calendarMonth: CalendarMonth
  readonly displayIndex: number
}
export interface WeekPartProps extends PartProps {
  readonly week: CalendarWeek
}
export interface NavPartProps extends PartProps {
  readonly previousMonth: Date | undefined
  readonly nextMonth: Date | undefined
  /** The handlers the previous and next buttons take; empty at the end of the range. */
  readonly onPreviousClick: ReadonlyArray<PartHandler>
  readonly onNextClick: ReadonlyArray<PartHandler>
}
export interface DropdownPartProps extends PartProps {
  readonly options: ReadonlyArray<DropdownOption> | undefined
  readonly disabled: boolean
  readonly classNames: Readonly<Record<string, string>>
}
export interface ChevronPartProps {
  readonly className?: string | undefined
  readonly orientation?: "up" | "down" | "left" | "right" | undefined
  readonly size?: number | undefined
  readonly disabled?: boolean | undefined
}

/** What `useDayPicker` returns, as far as the parts need it. */
export interface DayPickerContext {
  /** The components in use: react-day-picker's, with `components` over them (shadcn's Chevron and DayButton when none were given). */
  readonly components: CalendarComponents
  /** react-day-picker's own components, for a custom one to wrap. */
  readonly defaults: Required<CalendarComponents>
  readonly classNames: Readonly<Record<string, string>>
  readonly styles: Readonly<Record<string, Record<string, string | number>>> | undefined
  readonly labels: CalendarLabels
  readonly formatters: CalendarFormatters
  readonly dateLib: DateLib
  readonly months: ReadonlyArray<CalendarMonth>
  readonly previousMonth: Date | undefined
  readonly nextMonth: Date | undefined
}

type PartView<P> = (h: Html.H<any>, props: P, dp: DayPickerContext) => any

/**
 * react-day-picker's component names. Each is a view function of the
 * calendar's `h`, the part's props and the context; a custom one usually
 * wraps the default through `dp.defaults` or draws its element with `renderPart`.
 */
export interface CalendarComponents {
  readonly Button?: PartView<PartProps>
  readonly CaptionLabel?: PartView<PartProps>
  readonly Chevron?: PartView<ChevronPartProps>
  readonly Day?: PartView<DayPartProps>
  readonly DayButton?: PartView<DayPartProps>
  readonly Dropdown?: PartView<DropdownPartProps>
  readonly DropdownNav?: PartView<PartProps>
  readonly Footer?: PartView<PartProps>
  readonly Month?: PartView<MonthPartProps>
  readonly MonthCaption?: PartView<MonthPartProps>
  readonly MonthGrid?: PartView<PartProps>
  readonly Months?: PartView<PartProps>
  readonly MonthsDropdown?: PartView<DropdownPartProps>
  readonly Nav?: PartView<NavPartProps>
  readonly NextMonthButton?: PartView<PartProps>
  readonly Option?: PartView<PartProps>
  readonly PreviousMonthButton?: PartView<PartProps>
  readonly Root?: PartView<PartProps>
  readonly Select?: PartView<PartProps>
  readonly Week?: PartView<WeekPartProps>
  readonly Weekday?: PartView<PartProps>
  readonly Weekdays?: PartView<PartProps>
  readonly WeekNumber?: PartView<WeekPartProps>
  readonly WeekNumberHeader?: PartView<PartProps>
  readonly Weeks?: PartView<PartProps>
  readonly YearsDropdown?: PartView<DropdownPartProps>
}

/** Draws an element from a part's props: the attributes, handlers, mount and children. */
export const renderPart = (builder: any, props: PartProps): any => {
  let element = builder
  if (props.key !== undefined) element = element.key(props.key)
  for (const name in props.attrs) {
    const value = props.attrs[name]
    if (value !== undefined) element = element.attr(name, value)
  }
  if (props.value !== undefined) element = element.value(props.value)
  for (const entry of props.on) {
    element = entry.options === undefined ? element.on(entry.event, entry.handler) : element.on(entry.event, entry.handler, entry.options)
  }
  if (props.mount !== undefined) element = element.onMount(props.mount)
  return element.children(...props.children)
}

/** react-day-picker's `DayButton` effect: focus the button while `modifiers.focused`. */
const DayButtonBehavior = Mount.make("CalendarDayButton", { args: { focused: Schema.Boolean } }, (node: unknown, args, changes) =>
  Effect.gen(function*() {
    if (!(node instanceof HTMLElement)) return Component.noop
    // A freshly rendered month mounts its buttons before they are attached.
    for (let i = 0; i < 20 && !node.isConnected; i++) yield* Effect.yieldNow
    if (args.focused) node.focus()
    let last = args.focused
    yield* Stream.runForEach(changes, (next) =>
      Effect.sync(() => {
        if (next.focused !== last && next.focused) node.focus()
        last = next.focused
      }))
    return Component.noop
  }).pipe(Effect.scoped)
)

/**
 * react-day-picker's `useAnimation`, on the root. `monthTimes` are the shown
 * months; `signature` changes with anything that changes the weeks, so the
 * snapshot of the root (the "previous" month the next change animates away
 * from) is as fresh as the original's, which re-takes it after every render.
 */
const MonthAnimation = Mount.make(
  "CalendarMonthAnimation",
  {
    args: {
      enabled: Schema.Boolean,
      monthTimes: Schema.Array(Schema.Number),
      focused: Schema.Boolean,
      signature: Schema.String,
      classes: Schema.Record(Schema.String, Schema.String)
    },
    beforeCommit: true
  },
  (node: unknown, args, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      const root = node
      // react-day-picker's day buttons cancel the arrow, Page and Home/End keys
      // (no scrolling) and keep them from their ancestors. The root does it: a
      // key that changes the month drops the focused button, and its own
      // listener, before the event is done.
      const onKeyDown = (event: KeyboardEvent) => {
        if (NAV_KEYS.has(event.key) && event.target instanceof Element && event.target.closest("[data-day]") !== null) {
          event.preventDefault()
          event.stopPropagation()
        }
      }
      yield* Effect.acquireRelease(
        Effect.sync(() => root.addEventListener("keydown", onKeyDown)),
        () => Effect.sync(() => root.removeEventListener("keydown", onKeyDown))
      )
      let previousSnapshot: HTMLElement | null = null
      let previousMonths: ReadonlyArray<number> = args.monthTimes
      let animating = false
      const queryAll = (el: Element) => [...el.querySelectorAll("[data-animated-month]")]
      const query = (el: Element, name: string) => {
        const found = el.querySelector(`[data-animated-${name}]`)
        return found instanceof HTMLElement ? found : null
      }
      const run = (next: typeof args) => {
        const months = next.monthTimes
        const before = previousMonths
        previousMonths = months
        if (!next.enabled || months.length === 0 || before.length === 0 || months.length !== before.length) return
        const isSameMonth = months[0] === before[0]
        const isAfterPreviousMonth = months[0]! > before[0]!
        const captionAnimationClass = isAfterPreviousMonth ? next.classes.caption_after_enter! : next.classes.caption_before_enter!
        const weeksAnimationClass = isAfterPreviousMonth ? next.classes.weeks_after_enter! : next.classes.weeks_before_enter!
        const previousRootSnapshot = previousSnapshot
        const rootSnapshot = root.cloneNode(true)
        if (rootSnapshot instanceof HTMLElement) {
          // This effect can run while animating: clean the new snapshot up to the
          // state of one taken at rest, so the next month change animates right.
          for (const currentMonthSnapshot of queryAll(rootSnapshot)) {
            if (!(currentMonthSnapshot instanceof HTMLElement)) continue
            const previousMonthSnapshot = query(currentMonthSnapshot, "month")
            if (previousMonthSnapshot && currentMonthSnapshot.contains(previousMonthSnapshot)) {
              currentMonthSnapshot.removeChild(previousMonthSnapshot)
            }
            query(currentMonthSnapshot, "caption")?.classList.remove(captionAnimationClass)
            query(currentMonthSnapshot, "weeks")?.classList.remove(weeksAnimationClass)
          }
          previousSnapshot = rootSnapshot
        } else {
          previousSnapshot = null
        }
        // A focused day skips the animation: it can disturb it and is better for a11y.
        if (animating || isSameMonth || next.focused) return
        const previousMonthEls = previousRootSnapshot instanceof HTMLElement ? queryAll(previousRootSnapshot) : []
        const currentMonthEls = queryAll(root)
        if (!currentMonthEls.every((el) => el instanceof HTMLElement) || !previousMonthEls.every((el) => el instanceof HTMLElement)) return
        animating = true
        // Isolate the stacking context during the animation, and keep the nav clickable over the months.
        root.style.isolation = "isolate"
        const navEl = query(root, "nav")
        if (navEl) navEl.style.zIndex = "1"
        currentMonthEls.forEach((currentMonthEl, index) => {
          const previousMonthEl = previousMonthEls[index] as HTMLElement | undefined
          if (!previousMonthEl || !(currentMonthEl instanceof HTMLElement)) return
          // The new month.
          currentMonthEl.style.position = "relative"
          currentMonthEl.style.overflow = "hidden"
          const captionEl = query(currentMonthEl, "caption")
          if (captionEl) captionEl.classList.add(captionAnimationClass)
          const weeksEl = query(currentMonthEl, "weeks")
          if (weeksEl) weeksEl.classList.add(weeksAnimationClass)
          const cleanUp = () => {
            animating = false
            root.style.isolation = ""
            if (navEl) navEl.style.zIndex = ""
            if (captionEl) captionEl.classList.remove(captionAnimationClass)
            if (weeksEl) weeksEl.classList.remove(weeksAnimationClass)
            currentMonthEl.style.position = ""
            currentMonthEl.style.overflow = ""
            if (currentMonthEl.contains(previousMonthEl)) currentMonthEl.removeChild(previousMonthEl)
          }
          // The old month.
          previousMonthEl.style.pointerEvents = "none"
          previousMonthEl.style.position = "absolute"
          previousMonthEl.style.overflow = "hidden"
          previousMonthEl.setAttribute("aria-hidden", "true")
          // Only the new month shows its weekdays.
          const previousWeekdaysEl = query(previousMonthEl, "weekdays")
          if (previousWeekdaysEl) previousWeekdaysEl.style.opacity = "0"
          const previousCaptionEl = query(previousMonthEl, "caption")
          if (previousCaptionEl) {
            previousCaptionEl.classList.add(isAfterPreviousMonth ? next.classes.caption_before_exit! : next.classes.caption_after_exit!)
            previousCaptionEl.addEventListener("animationend", cleanUp)
          }
          const previousWeeksEl = query(previousMonthEl, "weeks")
          if (previousWeeksEl) {
            previousWeeksEl.classList.add(isAfterPreviousMonth ? next.classes.weeks_before_exit! : next.classes.weeks_after_exit!)
          }
          currentMonthEl.insertBefore(previousMonthEl, currentMonthEl.firstChild)
        })
      }
      run(args)
      yield* Stream.runForEach(changes, (next) => Effect.sync(() => run(next)))
      return Component.noop
    }).pipe(Effect.scoped)
)

// react-day-picker's own components, over `renderPart`.
const tag = (name: string): PartView<PartProps> => (h, props) => renderPart((h as any)[name], props)

const POLYGONS = {
  up: "6.77 17 12.5 11.43 18.24 17 20 15.28 12.5 8 5 15.28",
  down: "6.77 8 12.5 13.57 18.24 8 20 9.72 12.5 17 5 9.72",
  left: "16 18.112 9.81111111 12 16 5.87733333 14.0888889 4 6 12 14.0888889 20",
  right: "8 18.112 14.18888889 12 8 5.87733333 9.91111111 4 18 12 9.91111111 20"
} as const

const rdpComponents: Required<CalendarComponents> = {
  Button: tag("button"),
  CaptionLabel: tag("span"),
  Chevron: (h, { size = 24, orientation = "left", className }) =>
    h.svg
      .attr("class", className)
      .attr("width", String(size))
      .attr("height", String(size))
      .attr("viewBox", "0 0 24 24")
      .children(h.polygon.attr("points", POLYGONS[orientation])),
  Day: tag("td"),
  DayButton: (h, props) => renderPart(h.button, { ...props, mount: DayButtonBehavior({ focused: props.modifiers.focused === true }) }),
  Dropdown: (h, props, dp) => {
    const { options, classNames, disabled, attrs, on, value } = props
    const selected = options?.find((option) => String(option.value) === value)
    return h.span
      .attr("data-disabled", String(disabled))
      .attr("class", classNames.dropdown_root)
      .children(
        dp.components.Select!(
          h,
          {
            attrs: { ...attrs, class: [classNames.dropdown, attrs.class].join(" ") },
            on,
            value,
            children: (options ?? []).map((option) =>
              dp.components.Option!(
                h,
                {
                  key: String(option.value),
                  attrs: { value: String(option.value), disabled: option.disabled ? "" : undefined },
                  on: [],
                  children: [option.label]
                },
                dp
              )
            )
          },
          dp
        ),
        h.span
          .attr("class", classNames.caption_label)
          .attr("aria-hidden", "true")
          .children(
            selected?.label ?? "",
            dp.components.Chevron!(h, { orientation: "down", size: 18, className: classNames.chevron }, dp)
          )
      )
  },
  DropdownNav: tag("div"),
  Footer: tag("div"),
  Month: tag("div"),
  MonthCaption: tag("div"),
  MonthGrid: tag("table"),
  Months: tag("div"),
  MonthsDropdown: (h, props, dp) => dp.components.Dropdown!(h, props, dp),
  Nav: (h, props, dp) =>
    renderPart(h.nav, {
      ...props,
      children: [
        dp.components.PreviousMonthButton!(
          h,
          {
            attrs: {
              type: "button",
              class: dp.classNames.button_previous,
              tabindex: props.previousMonth ? undefined : "-1",
              "aria-disabled": props.previousMonth ? undefined : "true",
              "aria-label": dp.labels.labelPrevious(props.previousMonth)
            },
            on: props.onPreviousClick,
            children: [dp.components.Chevron!(h, { disabled: props.previousMonth ? undefined : true, className: dp.classNames.chevron, orientation: "left" }, dp)]
          },
          dp
        ),
        dp.components.NextMonthButton!(
          h,
          {
            attrs: {
              type: "button",
              class: dp.classNames.button_next,
              tabindex: props.nextMonth ? undefined : "-1",
              "aria-disabled": props.nextMonth ? undefined : "true",
              "aria-label": dp.labels.labelNext(props.nextMonth)
            },
            on: props.onNextClick,
            children: [dp.components.Chevron!(h, { disabled: props.nextMonth ? undefined : true, orientation: "right", className: dp.classNames.chevron }, dp)]
          },
          dp
        )
      ]
    }),
  NextMonthButton: (h, props, dp) => dp.components.Button!(h, props, dp),
  Option: tag("option"),
  PreviousMonthButton: (h, props, dp) => dp.components.Button!(h, props, dp),
  Root: tag("div"),
  Select: tag("select"),
  Week: tag("tr"),
  Weekday: tag("th"),
  Weekdays: (h, props) => h.thead.attr("aria-hidden", "true").children(renderPart(h.tr, props)),
  WeekNumber: tag("th"),
  WeekNumberHeader: tag("th"),
  Weeks: tag("tbody"),
  YearsDropdown: (h, props, dp) => dp.components.Dropdown!(h, props, dp)
}

// shadcn's own `Chevron` and `DayButton` (calendar.tsx).
const shadcnComponents: CalendarComponents = {
  Chevron: (h, { orientation }) =>
    orientation === "left" ? Icon(h, ChevronLeft, { className: "h-4 w-4" }) : Icon(h, ChevronRight, { className: "h-4 w-4" }),
  // `CalendarDayButton`: a later state wins a clash, and the button carries
  // `data-selected` because the cell, not the button, holds `aria-selected`.
  DayButton: (h, props, dp) => {
    const { modifiers } = props
    return dp.defaults.DayButton(
      h,
      {
        ...props,
        attrs: {
          ...props.attrs,
          "data-selected": modifiers.selected ? "true" : undefined,
          class: cn(
            props.attrs.class,
            modifiers.today && dayState.today,
            modifiers.outside && dayState.outside,
            modifiers.disabled && dayState.disabled,
            modifiers.selected && dayState.selected,
            modifiers.range_middle && dayState.range_middle
          )
        }
      },
      dp
    )
  }
}

// -----------------------------------------------------------------------------
// The view
// -----------------------------------------------------------------------------

const UNITLESS = new Set([
  "opacity", "zIndex", "flex", "flexGrow", "flexShrink", "fontWeight", "lineHeight", "order", "zoom", "scale", "aspectRatio",
  "gridRow", "gridColumn", "tabSize", "orphans", "widows", "fillOpacity", "strokeOpacity", "strokeWidth"
])

/** A React style object as CSS text. */
const cssText = (style: Readonly<Record<string, string | number | undefined>> | undefined): string | undefined => {
  if (style === undefined) return undefined
  const declarations: Array<string> = []
  for (const name of Object.keys(style)) {
    const value = style[name]
    if (value === undefined || value === null || value === "") continue
    const property = name.startsWith("--") ? name : name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
    declarations.push(`${property}: ${typeof value === "number" && value !== 0 && !UNITLESS.has(name) ? `${value}px` : value};`)
  }
  return declarations.length === 0 ? undefined : declarations.join(" ")
}

const SR_ONLY =
  "border: 0px; clip: rect(0px, 0px, 0px, 0px); height: 1px; margin: -1px; overflow: hidden; padding: 0px; position: absolute; width: 1px; white-space: nowrap; overflow-wrap: normal;"

const view = (h: any, model: any) => {
  const props = h.props as typeof CalendarProps.Type
  const config = configOf(props)
  const lib = config.lib
  const rtl = props.dir === "rtl"
  const animate = props.animate
  const classNames: Record<string, string> = {
    ...defaultClassNames,
    ...shadcnClassNames,
    ...(props.classNames as Record<string, string> | undefined)
  }
  const styles = props.styles as Record<string, Record<string, string | number>> | undefined
  const formatters = resolveFormatters(props.formatters as Partial<CalendarFormatters> | undefined)
  const labels = resolveLabels(props.labels as Partial<CalendarLabels> | undefined, lib.options.locale)
  const custom = props.components as CalendarComponents | undefined
  const components = (custom === undefined ? { ...rdpComponents, ...shadcnComponents } : { ...rdpComponents, ...custom }) as Required<CalendarComponents>

  const first = firstMonthOf(props, model.month)
  const months = buildMonths(config, first)
  const days = months.flatMap((month) => month.weeks.flatMap((week) => week.days))
  const selected = config.controlled ? config.selected : zonedSelection(config.mode, model.selected, config.timeZone)
  const getModifiers = createGetModifiers(config, days)
  const focusTarget = focusTargetOf(config, days, getModifiers, selected, model.lastFocused)
  const previousMonth = previousMonthOf(config, first)
  const nextMonth = nextMonthOf(config, first)
  const interactive = config.mode !== undefined || props.hasDayClick
  const range = config.mode === "range" && isRange(selected) ? selected : undefined
  const focusedDay = model.focused as string | null

  const dp: DayPickerContext = {
    components,
    defaults: rdpComponents,
    classNames,
    styles,
    labels,
    formatters,
    dateLib: lib,
    months,
    previousMonth,
    nextMonth
  }
  const style = (name: string) => cssText(styles?.[name])
  const part = <P extends PartProps | ChevronPartProps>(name: keyof CalendarComponents, partProps: P) =>
    (components[name] as PartView<P>)(h, partProps, dp)
  const none: ReadonlyArray<never> = []
  const animated = (name: string): Record<string, string | undefined> => (animate ? { [`data-animated-${name}`]: "true" } : {})

  // The nav buttons' handlers.
  const onPreviousClick: ReadonlyArray<PartHandler> = previousMonth ? [{ event: "click", handler: CalendarMessage.ClickedPrevious() }] : none
  const onNextClick: ReadonlyArray<PartHandler> = nextMonth ? [{ event: "click", handler: CalendarMessage.ClickedNext() }] : none
  const nav = () =>
    part("Nav", {
      attrs: { ...animated("nav"), class: classNames.nav, style: style("nav"), "aria-label": labels.labelNav() },
      on: none,
      children: none,
      previousMonth,
      nextMonth,
      onPreviousClick,
      onNextClick
    } satisfies NavPartProps)
  const aroundButton = (which: "previous" | "next") => {
    const isPrevious = which === "previous"
    const target = isPrevious ? previousMonth : nextMonth
    return part(isPrevious ? "PreviousMonthButton" : "NextMonthButton", {
      attrs: {
        type: "button",
        class: isPrevious ? classNames.button_previous : classNames.button_next,
        tabindex: target ? undefined : "-1",
        "aria-disabled": target ? undefined : "true",
        "aria-label": isPrevious ? labels.labelPrevious(previousMonth) : labels.labelNext(nextMonth),
        ...animated("button")
      },
      on: isPrevious ? onPreviousClick : onNextClick,
      children: [
        part("Chevron", {
          disabled: target ? undefined : true,
          className: classNames.chevron,
          orientation: isPrevious ? (rtl ? "right" : "left") : (rtl ? "left" : "right")
        } satisfies ChevronPartProps)
      ]
    } satisfies PartProps)
  }
  const showNav = !props.hideNavigation

  const monthOptions = (month: Date): ReadonlyArray<DropdownOption> => {
    const [navStart, navEnd] = navBounds(config)
    return lib.eachMonthOfInterval({ start: lib.startOfYear(month), end: lib.endOfYear(month) }).map((date) => ({
      label: formatters.formatMonthDropdown(date, lib),
      value: lib.getMonth(date),
      disabled: (navStart !== undefined && date < startOfMonth(navStart)) || (navEnd !== undefined && date > startOfMonth(navEnd)) || false
    }))
  }
  const yearOptions = (): ReadonlyArray<DropdownOption> | undefined => {
    const [navStart, navEnd] = navBounds(config)
    if (!navStart || !navEnd) return undefined
    const years = lib.eachYearOfInterval({ start: lib.startOfYear(navStart), end: lib.endOfYear(navEnd) })
    if (props.reverseYears) years.reverse()
    return years.map((year) => ({ label: formatters.formatYearDropdown(year, lib), value: lib.getYear(year), disabled: false }))
  }

  const caption = (month: CalendarMonth) => {
    const layout = config.captionLayout
    const text = formatters.formatCaption(month.date, lib.options, lib)
    if (layout === undefined || !layout.startsWith("dropdown")) {
      return part("CaptionLabel", {
        attrs: { class: classNames.caption_label, role: "status", "aria-live": "polite" },
        on: none,
        children: [text]
      })
    }
    const time = month.date.getTime()
    const monthControl = layout === "dropdown" || layout === "dropdown-months"
      ? part("MonthsDropdown", {
        key: "month",
        attrs: {
          class: classNames.months_dropdown,
          "aria-label": labels.labelMonthDropdown(),
          style: style("dropdown")
        },
        on: [{ event: "change", handler: ({ value }: { value: string }) => CalendarMessage.ChangedMonth({ time, value: Number(value) }) }],
        children: none,
        value: String(lib.getMonth(month.date)),
        options: monthOptions(month.date),
        disabled: config.disableNavigation,
        classNames
      } satisfies DropdownPartProps)
      : h.span.key("month").children(formatters.formatMonthDropdown(month.date, lib))
    const yearControl = layout === "dropdown" || layout === "dropdown-years"
      ? part("YearsDropdown", {
        key: "year",
        attrs: {
          class: classNames.years_dropdown,
          "aria-label": labels.labelYearDropdown(lib.options),
          style: style("dropdown")
        },
        on: [{ event: "change", handler: ({ value }: { value: string }) => CalendarMessage.ChangedYear({ time, value: Number(value) }) }],
        children: none,
        value: String(lib.getYear(month.date)),
        options: yearOptions(),
        disabled: config.disableNavigation,
        classNames
      } satisfies DropdownPartProps)
      : h.span.key("year").children(formatters.formatYearDropdown(month.date, lib))
    return part("DropdownNav", {
      attrs: { class: classNames.dropdowns, style: style("dropdowns") },
      on: none,
      children: [
        ...(lib.getMonthYearOrder() === "year-first" ? [yearControl, monthControl] : [monthControl, yearControl]),
        h.span.attr("role", "status").attr("aria-live", "polite").attr("style", SR_ONLY).children(text)
      ]
    })
  }

  // One day: the button's classes and the cell's, from the modifiers.
  const signature: Array<string> = []
  const dayCell = (day: CalendarDay) => {
    const modifiers: Record<string, boolean | undefined> = getModifiers(day)
    modifiers.focused = !modifiers.hidden && focusedDay !== null && focusedDay === day.key
    modifiers.selected = isSelectedOn(config, selected, day.date) || modifiers.selected
    if (config.mode === "range" && isRange(selected)) {
      const { from, to } = selected
      modifiers.range_start = Boolean(from && to && isSameDay(day.date, from))
      modifiers.range_end = Boolean(from && to && isSameDay(day.date, to))
      modifiers.range_middle = rangeIncludes(selected, day.date, true)
    }
    const modifiersClassNames = props.modifiersClassNames as Record<string, string> | undefined
    const modifiersStyles = props.modifiersStyles as Record<string, Record<string, string | number>> | undefined
    // `getClassNamesForModifiers` and `getStyleForModifiers`.
    const cellClasses = [classNames.day]
    let cellStyle: Record<string, string | number> = { ...styles?.day }
    for (const name of Object.keys(modifiers)) {
      if (modifiers[name] !== true) continue
      if (modifiersClassNames?.[name]) cellClasses.push(modifiersClassNames[name]!)
      else if (classNames[name]) cellClasses.push(classNames[name]!)
      cellStyle = { ...cellStyle, ...modifiersStyles?.[name] }
    }
    const modifierFlags = { ...modifiers } as Record<string, boolean | undefined>
    const ariaLabel = !interactive && !modifiers.hidden ? labels.labelGridcell(day.date, modifiers, lib.options, lib) : undefined
    const tabindex = focusTarget !== undefined && focusTarget.key === day.key ? "0" : "-1"
    const dayHandlers: Array<PartHandler> = [
      {
        event: "click",
        handler: (event: unknown) =>
          CalendarMessage.ClickedDay({ key: day.key, disabled: modifiers.disabled === true, modifiers: modifierFlags, event }),
        options: { preventDefault: true }
      },
      { event: "focus", handler: CalendarMessage.FocusedDay({ key: day.key, modifiers: modifierFlags }) },
      { event: "blur", handler: CalendarMessage.BlurredDay({ key: day.key, modifiers: modifierFlags }) },
      {
        event: "keydown",
        handler: (event: { key: string; shift: boolean }) =>
          NAV_KEYS.has(event.key) || props.hasDayKeyDown
            ? CalendarMessage.PressedKey({ key: event.key, shift: event.shift, day: day.key, modifiers: modifierFlags, event })
            : undefined
      },
      ...(props.hasDayMouseEnter
        ? [{ event: "pointerenter", handler: (event: unknown) => CalendarMessage.EnteredDay({ key: day.key, modifiers: modifierFlags, event }) }]
        : []),
      ...(props.hasDayMouseLeave
        ? [{ event: "pointerleave", handler: (event: unknown) => CalendarMessage.LeftDay({ key: day.key, modifiers: modifierFlags, event }) }]
        : [])
    ]
    const buttonClass = classNames.day_button
    const content = !modifiers.hidden && interactive
      ? part("DayButton", {
        day,
        modifiers,
        attrs: {
          class: buttonClass,
          style: style("day_button"),
          type: "button",
          disabled: !modifiers.focused && modifiers.disabled ? "" : undefined,
          "aria-disabled": modifiers.focused && modifiers.disabled ? "true" : undefined,
          tabindex,
          "aria-label": labels.labelDayButton(day.date, modifiers, lib.options, lib)
        },
        on: dayHandlers,
        children: [formatters.formatDay(day.date, lib.options, lib)]
      } satisfies DayPartProps)
      : !modifiers.hidden ? formatters.formatDay(day.date, lib.options, lib) : ""
    const cellClass = cellClasses.filter(Boolean).join(" ")
    signature.push(`${cellClass}|${tabindex}|${modifiers.focused}|${cellStyle === undefined ? "" : cssText(cellStyle) ?? ""}`)
    return part("Day", {
      key: day.key,
      day,
      modifiers,
      attrs: {
        class: cellClass,
        style: cssText(cellStyle),
        role: "gridcell",
        "aria-selected": modifiers.selected ? "true" : undefined,
        "aria-label": ariaLabel,
        "data-day": day.isoDate,
        "data-month": day.outside ? day.dateMonthId : undefined,
        "data-selected": modifiers.selected ? "true" : undefined,
        "data-disabled": modifiers.disabled ? "true" : undefined,
        "data-hidden": modifiers.hidden ? "true" : undefined,
        "data-outside": day.outside ? "true" : undefined,
        "data-focused": modifiers.focused ? "true" : undefined,
        "data-today": modifiers.today ? "true" : undefined
      },
      on: none,
      children: [content]
    } satisfies DayPartProps)
  }

  // `getWeekdays`: the week of `today`, from the week's first day.
  const weekdayStart = config.broadcastCalendar
    ? startOfBroadcastWeek(config.today)
    : startOfWeek(config.today, config.weekStartsOn)
  const weekdayDates = Array.from({ length: 7 }, (_, i) => addDays(weekdayStart, i))
  const footerView = typeof props.footer === "function" ? (props.footer as (h: unknown) => unknown)(h) : props.footer

  const monthParts = months.map((month, index) => {
    const weekRows = month.weeks.map((week, weekIndex) =>
      part("Week", {
        key: `week-${week.days[0]!.key}-${weekIndex}`,
        week,
        attrs: { class: classNames.week, style: style("week") },
        on: none,
        children: [
          props.showWeekNumber
            ? part("WeekNumber", {
              key: "week-number",
              week,
              attrs: {
                style: style("week_number"),
                "aria-label": labels.labelWeekNumber(week.weekNumber, { locale: lib.options.locale }),
                class: classNames.week_number,
                scope: "row",
                role: "rowheader"
              },
              on: none,
              children: [formatters.formatWeekNumber(week.weekNumber, lib)]
            } satisfies WeekPartProps)
            : null,
          week.days.map(dayCell)
        ]
      } satisfies WeekPartProps)
    )
    return part("Month", {
      key: `month-${index}`,
      calendarMonth: month,
      displayIndex: index,
      attrs: { ...animated("month"), class: classNames.month, style: style("month") },
      on: none,
      children: [
        props.navLayout === "around" && showNav && index === 0 ? aroundButton("previous") : null,
        part("MonthCaption", {
          calendarMonth: month,
          displayIndex: index,
          attrs: { ...animated("caption"), class: classNames.month_caption, style: style("month_caption") },
          on: none,
          children: [caption(month)]
        } satisfies MonthPartProps),
        props.navLayout === "around" && showNav && index === config.numberOfMonths - 1 ? aroundButton("next") : null,
        index === config.numberOfMonths - 1 && props.navLayout === "after" && showNav ? nav() : null,
        part("MonthGrid", {
          attrs: {
            role: "grid",
            "aria-multiselectable": String(config.mode === "multiple" || config.mode === "range"),
            "aria-label": labels.labelGrid(month.date, lib.options, lib) || undefined,
            class: classNames.month_grid,
            style: style("month_grid")
          },
          on: none,
          children: [
            props.hideWeekdays ? null : part("Weekdays", {
              attrs: { ...animated("weekdays"), class: classNames.weekdays, style: style("weekdays") },
              on: none,
              children: [
                props.showWeekNumber
                  ? part("WeekNumberHeader", {
                    key: "week-number-header",
                    attrs: {
                      "aria-label": labels.labelWeekNumberHeader(lib.options),
                      class: classNames.week_number_header,
                      style: style("week_number_header"),
                      scope: "col"
                    },
                    on: none,
                    children: [formatters.formatWeekNumberHeader()]
                  })
                  : null,
                weekdayDates.map((weekday) =>
                  part("Weekday", {
                    key: `weekday-${weekday.getDay()}`,
                    attrs: {
                      "aria-label": labels.labelWeekday(weekday, lib.options, lib),
                      class: classNames.weekday,
                      style: style("weekday"),
                      scope: "col"
                    },
                    on: none,
                    children: [formatters.formatWeekdayName(weekday, lib.options, lib)]
                  })
                )
              ]
            }),
            part("Weeks", {
              attrs: { ...animated("weeks"), class: classNames.weeks, style: style("weeks") },
              on: none,
              children: weekRows
            })
          ]
        })
      ]
    } satisfies MonthPartProps)
  })

  const monthsEl = part("Months", {
    attrs: { class: classNames.months, style: style("months") },
    on: none,
    children: [showNav && !props.navLayout ? nav() : null, monthParts]
  })

  return part("Root", {
    attrs: {
      class: [classNames.root, props.className].filter(Boolean).join(" "),
      style: cssText({ ...styles?.root, ...(props.style as Record<string, string | number> | undefined) }),
      dir: props.dir,
      id: props.id,
      lang: props.lang ?? lib.options.locale.code,
      "data-mode": config.mode,
      "data-required": props.required === undefined ? undefined : String(props.required),
      "data-multiple-months": config.numberOfMonths > 1 ? "true" : undefined,
      "data-week-numbers": props.showWeekNumber ? "true" : undefined,
      "data-broadcast-calendar": config.broadcastCalendar ? "true" : undefined,
      "data-nav-layout": props.navLayout
    },
    on: none,
    mount: MonthAnimation({
      enabled: animate,
      monthTimes: animate ? months.map((month) => month.date.getTime()) : [],
      focused: focusedDay !== null,
      signature: animate ? signature.join(";") : "",
      classes: Object.fromEntries(ANIMATION_CLASSES.map((name) => [name, classNames[name]!]))
    }),
    children: [
      monthsEl,
      props.footer
        ? part("Footer", {
          attrs: { class: classNames.footer, style: style("footer"), role: "status", "aria-live": "polite" },
          on: none,
          children: [footerView]
        })
        : null
    ]
  })
}

// -----------------------------------------------------------------------------
// The component
// -----------------------------------------------------------------------------

type Selection = Date | ReadonlyArray<Date> | DateRange | undefined

type StyleObject = Readonly<Record<string, string | number>>

/** A day callback: the day's date, its modifiers, and the event's payload (a pointer or key payload). */
type DayCallback<M> = (date: Date, modifiers: DayModifiers, event: any) => M | undefined

export interface CalendarOptions<M> {
  /** Tells two calendars in one view apart. */
  readonly key?: string | undefined
  readonly mode?: "single" | "multiple" | "range" | undefined
  readonly selected?: Selection
  /**
   * With `onSelect` the caller owns `selected`; without it the calendar keeps
   * the selection itself (seeded from `selected`).
   */
  readonly onSelect?: ((selected: any, triggerDate: Date, modifiers: DayModifiers, event: any) => M | undefined) | undefined
  /** The first month shown, controlled. */
  readonly month?: Date | undefined
  readonly defaultMonth?: Date | undefined
  readonly onMonthChange?: ((month: Date) => M | undefined) | undefined
  readonly numberOfMonths?: number | undefined
  /** Default `true`, shadcn's. */
  readonly showOutsideDays?: boolean | undefined
  /** The current day. Defaults to the clock's; pass one to keep a page deterministic. */
  readonly today?: Date | undefined
  readonly disabled?: Matcher | ReadonlyArray<Matcher> | undefined
  readonly hidden?: Matcher | ReadonlyArray<Matcher> | undefined
  /** Custom modifiers: a name and the days it matches. Each one a day has adds a class (`modifiersClassNames`) and a style (`modifiersStyles`). */
  readonly modifiers?: Readonly<Record<string, Matcher | ReadonlyArray<Matcher>>> | undefined
  readonly modifiersClassNames?: Readonly<Record<string, string>> | undefined
  readonly modifiersStyles?: Readonly<Record<string, StyleObject>> | undefined
  readonly startMonth?: Date | undefined
  readonly endMonth?: Date | undefined
  /** Default: the locale's (Sunday for en-US). */
  readonly weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | undefined
  readonly firstWeekContainsDate?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | undefined
  /** Weeks start on Monday and are numbered by ISO 8601. */
  readonly ISOWeek?: boolean | undefined
  /** Weeks start on Monday and each month is 4 or 5 broadcast weeks. */
  readonly broadcastCalendar?: boolean | undefined
  /** An IANA time zone (`"Pacific/Auckland"`): the calendar reads every date in it. */
  readonly timeZone?: string | undefined
  /** The numbering system of formatted numbers: `"latn"` (default), `"arab"`, `"deva"`, `"thai"`... */
  readonly numerals?: string | undefined
  readonly showWeekNumber?: boolean | undefined
  /** A date-fns locale (`import { fr } from "date-fns/locale/fr"`), with react-day-picker's optional `labels`. */
  readonly locale?: CalendarLocale | undefined
  readonly lang?: string | undefined
  readonly dir?: "ltr" | "rtl" | undefined
  readonly captionLayout?: CaptionLayout | undefined
  readonly navLayout?: NavLayout | undefined
  readonly hideNavigation?: boolean | undefined
  readonly hideWeekdays?: boolean | undefined
  readonly disableNavigation?: boolean | undefined
  readonly pagedNavigation?: boolean | undefined
  readonly reverseMonths?: boolean | undefined
  readonly reverseYears?: boolean | undefined
  /** Animate month changes with react-day-picker's `rdp-*_enter` / `_exit` classes (the page supplies the CSS). */
  readonly animate?: boolean | undefined
  /** Text, or a function of the calendar's `h` that draws the footer (static content). */
  readonly footer?: string | ((h: Html.H<any>) => unknown) | undefined
  readonly fixedWeeks?: boolean | undefined
  readonly required?: boolean | undefined
  readonly min?: number | undefined
  readonly max?: number | undefined
  readonly autoFocus?: boolean | undefined
  readonly id?: string | undefined
  readonly className?: string | undefined
  /** Replaces entries of react-day-picker's class map, after shadcn's. */
  readonly classNames?: Readonly<Record<string, string>> | undefined
  /** Inline style of the root. */
  readonly style?: StyleObject | undefined
  /** Inline styles by class-map key (`day`, `caption_label`, `nav`...). */
  readonly styles?: Readonly<Record<string, StyleObject>> | undefined
  /** View functions keyed like react-day-picker's components; replaces shadcn's `Chevron` and `DayButton`, as in the original. */
  readonly components?: CalendarComponents | undefined
  readonly formatters?: Partial<CalendarFormatters> | undefined
  readonly labels?: Partial<CalendarLabels> | undefined
  readonly onDayClick?: DayCallback<M> | undefined
  readonly onDayFocus?: ((date: Date, modifiers: DayModifiers) => M | undefined) | undefined
  readonly onDayBlur?: ((date: Date, modifiers: DayModifiers) => M | undefined) | undefined
  readonly onDayKeyDown?: DayCallback<M> | undefined
  readonly onDayMouseEnter?: DayCallback<M> | undefined
  readonly onDayMouseLeave?: DayCallback<M> | undefined
  /** The month the previous button went to. */
  readonly onPrevClick?: ((month: Date) => M | undefined) | undefined
  readonly onNextClick?: ((month: Date) => M | undefined) | undefined
}

/**
 * ```ts
 * Calendar(h, {
 *   mode: "single",
 *   selected: model.date,
 *   onSelect: (date) => Message.PickedDate({ date }),
 *   className: "rounded-md border"
 * })
 * ```
 */
const Calendar = <M>(h: Html.H<M>, options: CalendarOptions<M> = {}) =>
  CalendarState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.mode === undefined ? {} : { mode: options.mode }),
      ...(options.selected === undefined ? {} : { selected: options.selected }),
      controlled: options.onSelect !== undefined,
      ...(options.month === undefined ? {} : { month: options.month }),
      ...(options.defaultMonth === undefined ? {} : { defaultMonth: options.defaultMonth }),
      numberOfMonths: options.numberOfMonths ?? 1,
      showOutsideDays: options.showOutsideDays ?? true,
      today: options.today ?? new Date(),
      ...(options.disabled === undefined ? {} : { disabled: options.disabled }),
      ...(options.hidden === undefined ? {} : { hidden: options.hidden }),
      ...(options.modifiers === undefined ? {} : { modifiers: options.modifiers }),
      ...(options.modifiersClassNames === undefined ? {} : { modifiersClassNames: options.modifiersClassNames }),
      ...(options.modifiersStyles === undefined ? {} : { modifiersStyles: options.modifiersStyles }),
      ...(options.startMonth === undefined ? {} : { startMonth: options.startMonth }),
      ...(options.endMonth === undefined ? {} : { endMonth: options.endMonth }),
      ...(options.weekStartsOn === undefined ? {} : { weekStartsOn: options.weekStartsOn }),
      ...(options.firstWeekContainsDate === undefined ? {} : { firstWeekContainsDate: options.firstWeekContainsDate }),
      ISOWeek: options.ISOWeek === true,
      broadcastCalendar: options.broadcastCalendar === true,
      ...(options.timeZone === undefined ? {} : { timeZone: options.timeZone }),
      ...(options.numerals === undefined ? {} : { numerals: options.numerals }),
      showWeekNumber: options.showWeekNumber === true,
      ...(options.locale === undefined ? {} : { locale: options.locale }),
      ...(options.lang === undefined ? {} : { lang: options.lang }),
      ...(options.dir === undefined ? {} : { dir: options.dir }),
      ...(options.captionLayout === undefined ? {} : { captionLayout: options.captionLayout }),
      ...(options.navLayout === undefined ? {} : { navLayout: options.navLayout }),
      hideNavigation: options.hideNavigation === true,
      hideWeekdays: options.hideWeekdays === true,
      disableNavigation: options.disableNavigation === true,
      pagedNavigation: options.pagedNavigation === true,
      reverseMonths: options.reverseMonths === true,
      reverseYears: options.reverseYears === true,
      animate: options.animate === true,
      ...(options.footer === undefined ? {} : { footer: options.footer }),
      fixedWeeks: options.fixedWeeks === true,
      ...(options.required === undefined ? {} : { required: options.required }),
      ...(options.min === undefined ? {} : { min: options.min }),
      ...(options.max === undefined ? {} : { max: options.max }),
      autoFocus: options.autoFocus === true,
      ...(options.id === undefined ? {} : { id: options.id }),
      className: cn("p-3", options.className),
      ...(options.classNames === undefined ? {} : { classNames: options.classNames }),
      ...(options.style === undefined ? {} : { style: options.style }),
      ...(options.styles === undefined ? {} : { styles: options.styles }),
      ...(options.components === undefined ? {} : { components: options.components }),
      ...(options.formatters === undefined ? {} : { formatters: options.formatters }),
      ...(options.labels === undefined ? {} : { labels: options.labels }),
      hasDayClick: options.onDayClick !== undefined,
      hasDayKeyDown: options.onDayKeyDown !== undefined,
      hasDayMouseEnter: options.onDayMouseEnter !== undefined,
      hasDayMouseLeave: options.onDayMouseLeave !== undefined
    },
    onEmit: {
      Selected: ({ value, date, modifiers, event }: { value: unknown; date: Date; modifiers: DayModifiers; event: unknown }) =>
        options.onSelect?.(value, date, modifiers, event),
      MonthChanged: ({ month }: { month: Date }) => options.onMonthChange?.(month),
      PreviousClicked: ({ month }: { month: Date }) => options.onPrevClick?.(month),
      NextClicked: ({ month }: { month: Date }) => options.onNextClick?.(month),
      DayClicked: ({ date, modifiers, event }: { date: Date; modifiers: DayModifiers; event: unknown }) =>
        options.onDayClick?.(date, modifiers, event),
      DayFocused: ({ date, modifiers }: { date: Date; modifiers: DayModifiers }) => options.onDayFocus?.(date, modifiers),
      DayBlurred: ({ date, modifiers }: { date: Date; modifiers: DayModifiers }) => options.onDayBlur?.(date, modifiers),
      DayKeyDown: ({ date, modifiers, event }: { date: Date; modifiers: DayModifiers; event: unknown }) =>
        options.onDayKeyDown?.(date, modifiers, event),
      DayMouseEnter: ({ date, modifiers, event }: { date: Date; modifiers: DayModifiers; event: unknown }) =>
        options.onDayMouseEnter?.(date, modifiers, event),
      DayMouseLeave: ({ date, modifiers, event }: { date: Date; modifiers: DayModifiers; event: unknown }) =>
        options.onDayMouseLeave?.(date, modifiers, event)
    }
  } as any)

export { Calendar }
export type { CaptionLayout, NavLayout, Selection }
