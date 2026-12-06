import {
  GANTT_GROUPS,
  GANTT_MIN_DAYS,
  GANTT_TOTAL_DAYS,
  GanttDragMode,
  GanttTask,
  GanttZoom,
  INITIAL_GANTT_TASKS,
  ganttClamp,
  ganttPlaced,
  ganttSameTasks,
  ganttSnapped,
  ganttTaskRange,
  ganttTicksFor,
  ganttWeighted,
} from '@repo/design-system/ui/block-gantt-timeline-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockGanttTimelineModel = Schema.Struct({
  tasks: Schema.Array(GanttTask),
  past: Schema.Array(Schema.Array(GanttTask)),
  zoom: GanttZoom,
  collapsed: Schema.Array(Schema.String),
  drag: Schema.NullOr(
    Schema.Struct({ id: Schema.String, mode: GanttDragMode, days: Schema.Number }),
  ),
  active: Schema.String,
  announce: Schema.String,
  scrollSeq: Schema.Number,
});
export type BlockGanttTimelineModel = typeof BlockGanttTimelineModel.Type;

export const BlockGanttTimelineMessage = UiSchema.TaggedEnum({
  Zoomed: { zoom: GanttZoom },
  Toggled: { group: Schema.String },
  Focused: { id: Schema.String },
  DragStarted: { id: Schema.String, mode: GanttDragMode },
  DragMoved: { days: Schema.Number },
  DragEnded: {},
  DragCancelled: {},
  Nudged: { id: Schema.String, start: Schema.Number, dur: Schema.Number },
  Undone: {},
  Reset: {},
  WentToday: {},
});
export type BlockGanttTimelineMessage = typeof BlockGanttTimelineMessage.Type;

export const blockGanttTimelineSpec = {
  name: 'BlockGanttTimeline',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: BlockGanttTimelineModel,
  message: BlockGanttTimelineMessage,
} as const;

const definition = Component.define(blockGanttTimelineSpec);

function withTask(
  tasks: ReadonlyArray<GanttTask>,
  id: string,
  next: { readonly start: number; readonly dur: number },
) {
  return tasks.map((t) => (t.id === id ? { ...t, start: next.start, dur: next.dur } : t));
}

function settled(
  model: BlockGanttTimelineModel,
  tasks: ReadonlyArray<GanttTask>,
  id: string,
): Partial<BlockGanttTimelineModel> {
  const t = tasks.find((x) => x.id === id);
  return {
    tasks,
    past: [...model.past, model.tasks],
    drag: null,
    announce: t === undefined ? '' : `${t.name} now runs ${ganttTaskRange(t)}.`,
  };
}

const blockGanttTimelineStateRaw = {
  init: definition.init((): BlockGanttTimelineModel => ({
    tasks: INITIAL_GANTT_TASKS,
    past: [],
    zoom: 'week',
    collapsed: [],
    drag: null,
    active: 'survey',
    announce: '',
    scrollSeq: 0,
  })),
  update: definition.update({
    Zoomed: ($, { zoom }) => $.evolve({ zoom }),
    Toggled: ($, { group }) =>
      $.evolve({
        collapsed: $.model.collapsed.includes(group)
          ? $.model.collapsed.filter((g) => g !== group)
          : [...$.model.collapsed, group],
      }),
    Focused: ($, { id }) => ($.model.active === id ? $.model : $.evolve({ active: id })),
    DragStarted: ($, { id, mode }) => $.evolve({ drag: { id, mode, days: 0 }, active: id }),
    DragMoved: ($, { days }) =>
      $.model.drag === null ? $.model : $.evolve({ drag: { ...$.model.drag, days } }),
    DragEnded: ($) => {
      const { drag } = $.model;
      const task = drag === null ? undefined : $.model.tasks.find((t) => t.id === drag.id);
      if (drag === null || task === undefined) {
        return $.model;
      }
      const next = ganttSnapped(ganttPlaced(drag, task));
      if (next.start === task.start && next.dur === task.dur) {
        return $.evolve({ drag: null });
      }
      return $.evolve(settled($.model, withTask($.model.tasks, task.id, next), task.id));
    },
    DragCancelled: ($) => $.evolve({ drag: null }),
    Nudged: ($, { id, start, dur }) => {
      const task = $.model.tasks.find((t) => t.id === id);
      if (task === undefined) {
        return $.model;
      }
      const nextDur = ganttClamp(task.dur + dur, GANTT_MIN_DAYS, GANTT_TOTAL_DAYS - task.start);
      const nextStart = ganttClamp(task.start + start, 0, GANTT_TOTAL_DAYS - nextDur);
      if (nextStart === task.start && nextDur === task.dur) {
        return $.model;
      }
      return $.evolve(
        settled($.model, withTask($.model.tasks, id, { start: nextStart, dur: nextDur }), id),
      );
    },
    Undone: ($) => {
      const last = $.model.past.at(-1);
      if (last === undefined) {
        return $.model;
      }
      return $.evolve({
        tasks: last,
        past: $.model.past.slice(0, -1),
        drag: null,
        announce: 'Undid the last change.',
      });
    },
    Reset: ($) =>
      ganttSameTasks($.model.tasks, INITIAL_GANTT_TASKS)
        ? $.model
        : $.evolve({
            tasks: INITIAL_GANTT_TASKS,
            past: [...$.model.past, $.model.tasks],
            drag: null,
            announce: 'Timeline reset.',
          }),
    WentToday: ($) => $.evolve({ scrollSeq: $.model.scrollSeq + 1 }),
  }),
};

export type GanttRow =
  | { readonly kind: 'group'; readonly group: (typeof GANTT_GROUPS)[number] }
  | { readonly kind: 'task'; readonly task: GanttTask };

export function blockGanttTimelineView(model: BlockGanttTimelineModel) {
  const hidden = (group: string) => model.collapsed.includes(group);
  const at = (t: GanttTask) => ganttPlaced(model.drag, t);
  const byId = new Map(model.tasks.map((t) => [t.id, t]));

  const rows: ReadonlyArray<GanttRow> = GANTT_GROUPS.flatMap((g): Array<GanttRow> => [
    { kind: 'group', group: g },
    ...(hidden(g.id)
      ? []
      : model.tasks
          .filter((t) => t.group === g.id)
          .map((task): GanttRow => ({ kind: 'task', task }))),
  ]);

  const rowOf = new Map<string, number>();
  for (const [i, r] of rows.entries()) {
    if (r.kind === 'task') {
      rowOf.set(r.task.id, i);
    }
  }

  const overall = Math.round(ganttWeighted(model.tasks));
  const ticks = ganttTicksFor(model.zoom);
  const canReset = !ganttSameTasks(model.tasks, INITIAL_GANTT_TASKS);

  return { hidden, at, byId, rows, rowOf, overall, ticks, canReset };
}

type BlockGanttTimelineStateUpdate = Component.Update<
  typeof blockGanttTimelineSpec.model.Type,
  typeof blockGanttTimelineSpec.message.Type,
  never,
  typeof blockGanttTimelineSpec.props.Type
>;

export const blockGanttTimelineState = {
  ...blockGanttTimelineStateRaw,
  update: ($: BlockGanttTimelineStateUpdate, message: typeof blockGanttTimelineSpec.message.Type) =>
    blockGanttTimelineStateRaw.update($, message),
};
