import { beatSubscription } from '@repo/design-system/ui/agent-kit';
import {
  REPEATS,
  ROUTINES,
  STEP_COUNT,
  lastRunLabel,
  newRoutine,
} from '@repo/design-system/ui/block-agent-routines-data';
import type { Routine } from '@repo/design-system/ui/block-agent-routines-data';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

const ScheduleSchema = Schema.Struct({
  repeat: Schema.Literals(['hourly', 'daily', 'weekdays', 'weekly']),
  time: Schema.String,
  day: Schema.Number,
});

const RoutineSchema = Schema.Struct({
  id: Schema.Number,
  name: Schema.String,
  schedule: ScheduleSchema,
  on: Schema.Boolean,
  reads: Schema.Array(Schema.String),
  posts: Schema.String,
  dest: Schema.String,
  steps: Schema.Array(Schema.String),
  last: Schema.String,
  history: Schema.String,
  step: Schema.Number,
});

export const RoutinesMessage = UiSchema.TaggedEnum({
  Beat: {},
  Toggle: { id: Schema.Number, on: Schema.Boolean },
  Open: { id: Schema.Number },
  RunNow: { id: Schema.Number },
  Stop: { id: Schema.Number },
  Add: {},
  Rename: { id: Schema.Number, value: Schema.String },
  Repeat: { id: Schema.Number, value: Schema.String },
  Day: { id: Schema.Number, value: Schema.Number },
  Time: { id: Schema.Number, value: Schema.String },
});

export const routinesSpec = {
  name: 'DesignSystemAgentRoutines',
  props: Schema.Struct({ beatMs: Schema.Number, className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    routines: Schema.Array(RoutineSchema),
    open: Schema.Number,
    nextId: Schema.Number,
    run: Schema.Number,
    beat: Schema.Number,
    note: Schema.String,
  }),
  message: RoutinesMessage,
} as const;

export type RoutinesModel = typeof routinesSpec.model.Type;
type Update = Component.Update<
  RoutinesModel,
  typeof RoutinesMessage.Type,
  never,
  typeof routinesSpec.props.Type
>;

const named = (m: RoutinesModel, id: number, fallback: string) =>
  m.routines.find((r) => r.id === id)?.name ?? fallback;

const change = (m: RoutinesModel, id: number, patch: (r: Routine) => Routine) =>
  m.routines.map((r) => (r.id === id ? patch(r) : r));

const beat = ($: Update) => {
  const done: Array<string> = [];
  const routines = $.model.routines.map((r): Routine => {
    if (r.step === 0) {
      return r;
    }
    if (r.step < STEP_COUNT) {
      return { ...r, step: r.step + 1 };
    }
    done.push(r.name);
    return { ...r, step: 0, last: lastRunLabel(), history: `${r.history}g`.slice(-12) };
  });
  return $.evolve({
    routines,
    beat: $.model.beat + 1,
    ...(done.length > 0 ? { note: `${done.join(', ')} finished.` } : {}),
  });
};

export const routinesState = {
  init: (): RoutinesModel => ({
    routines: ROUTINES,
    open: 0,
    nextId: 5,
    run: 0,
    beat: 0,
    note: '',
  }),
  update: ($: Update, m: typeof RoutinesMessage.Type) => {
    const { model } = $;
    switch (m._tag) {
      case 'Beat': {
        return beat($);
      }
      case 'Toggle': {
        const r = model.routines.find((x) => x.id === m.id);
        return $.evolve({
          routines: change(model, m.id, (x) => ({ ...x, on: m.on })),
          note: r === undefined ? '' : `${r.name} is ${m.on ? 'on schedule' : 'paused'}.`,
        });
      }
      case 'Open': {
        return $.evolve({ open: model.open === m.id ? 0 : m.id });
      }
      case 'RunNow': {
        return $.evolve({
          routines: change(model, m.id, (x) => (x.step === 0 ? { ...x, step: 1 } : x)),
          run: model.run + 1,
          note: `${named(model, m.id, 'Routine')} started.`,
        });
      }
      case 'Stop': {
        return $.evolve({
          routines: change(model, m.id, (x) => ({ ...x, step: 0 })),
          note: `${named(model, m.id, 'Routine')} stopped.`,
        });
      }
      case 'Add': {
        return $.evolve({
          routines: [...model.routines, newRoutine(model.nextId)],
          open: model.nextId,
          nextId: model.nextId + 1,
          note: 'New routine added. Choose when it runs.',
        });
      }
      case 'Rename': {
        return $.evolve({ routines: change(model, m.id, (x) => ({ ...x, name: m.value })) });
      }
      case 'Repeat': {
        const repeat = REPEATS.find((r) => r.value === m.value)?.value;
        return repeat === undefined
          ? model
          : $.evolve({
              routines: change(model, m.id, (x) => ({ ...x, schedule: { ...x.schedule, repeat } })),
            });
      }
      case 'Day': {
        return $.evolve({
          routines: change(model, m.id, (x) => ({
            ...x,
            schedule: { ...x.schedule, day: m.value },
          })),
        });
      }
      case 'Time': {
        return $.evolve({
          routines: change(model, m.id, (x) => ({
            ...x,
            schedule: { ...x.schedule, time: m.value },
          })),
        });
      }
    }
  },
  /** One beat at a time while some routine runs by hand. Stop or the last step ends the run and no further beat comes. */
  subscriptions: ({
    model,
    props,
  }: {
    readonly model: RoutinesModel;
    readonly props: { readonly beatMs: number };
  }) => [
    beatSubscription(
      'agent-routines-beat',
      model.routines.some((r) => r.step > 0),
      [model.run, model.beat],
      props.beatMs,
      RoutinesMessage.Beat(),
    ),
  ],
};
