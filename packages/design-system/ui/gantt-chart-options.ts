import type { SchedulingColor } from '@repo/design-system/ui/event-calendar-options';

export type GanttScale = 'day' | 'week' | 'month' | 'quarter' | 'year';

export type GanttTask = {
  readonly id: string;
  readonly title: string;
  /** The id of the group this row sits under. */
  readonly parent?: string | undefined;
  /** Epoch milliseconds. A group ignores both: its children set them. */
  readonly start: number;
  /** Epoch milliseconds, exclusive. */
  readonly end: number;
  /** 0 to 100. */
  readonly progress?: number | undefined;
  readonly color?: SchedulingColor | undefined;
};

export type GanttChartOptions<M> = {
  /** Tells two charts in one view apart. */
  readonly key?: string | undefined;
  /** Now, in epoch milliseconds: the line for today and where Today goes. The caller reads the clock. */
  readonly today: number;
  readonly tasks: ReadonlyArray<GanttTask>;
  readonly defaultScale?: GanttScale | undefined;
  /** A day to center on, in epoch milliseconds. Left out, `today`. */
  readonly defaultDate?: number | undefined;
  readonly label?: string | undefined;
  /** The heading of the task list. Left out, Resources. */
  readonly resourcesLabel?: string | undefined;
  /** A task was selected for inspection. */
  readonly onTaskSelect?: ((id: string) => M | undefined) | undefined;
  /** The scale changed, by the scale buttons or the zoom buttons. */
  readonly onScaleChange?: ((scale: GanttScale) => M | undefined) | undefined;
};
