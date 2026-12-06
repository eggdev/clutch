export type EventCalendarView = 'month' | 'week' | 'day' | 'agenda';

/** A chart color of an event or a task, one of five roles. */
export type SchedulingColor = 1 | 2 | 3 | 4 | 5;

export type CalendarEvent = {
  readonly id: string;
  readonly title: string;
  /** Epoch milliseconds, read in local time. */
  readonly start: number;
  /** Epoch milliseconds. */
  readonly end: number;
  readonly allDay?: boolean | undefined;
  readonly color?: SchedulingColor | undefined;
};

/** The days a view shows. `end` is exclusive. */
export type EventCalendarRange = {
  readonly view: EventCalendarView;
  readonly start: number;
  readonly end: number;
};

export type EventCalendarOptions<M> = {
  /** Tells two calendars in one view apart. */
  readonly key?: string | undefined;
  /** Now, in epoch milliseconds: the highlighted day, the line for the time and where Today goes. The caller reads the clock. */
  readonly today: number;
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly defaultView?: EventCalendarView | undefined;
  /** A day to open on, in epoch milliseconds. Left out, `today`. */
  readonly defaultDate?: number | undefined;
  /** 0 is Sunday. Left out, 0. */
  readonly weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | undefined;
  /** The hours the week and day views show. Left out, 8 to 18. */
  readonly dayStartHour?: number | undefined;
  readonly dayEndHour?: number | undefined;
  readonly label?: string | undefined;
  /** The view, or the range it shows, changed. */
  readonly onRangeChange?: ((range: EventCalendarRange) => M | undefined) | undefined;
  /** An event was selected for inspection. */
  readonly onEventSelect?: ((id: string) => M | undefined) | undefined;
  /** The New event button added an event. */
  readonly onEventCreate?: ((event: CalendarEvent) => M | undefined) | undefined;
};
