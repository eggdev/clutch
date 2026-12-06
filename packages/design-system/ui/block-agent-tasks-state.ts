import { beatSubscription } from '@repo/design-system/ui/agent-kit';
import {
  BRANCHES,
  INITIAL,
  MODELS,
  OP_BEATS,
  READY_AT,
  REPOS,
  capitalised,
  isBusy,
  makeTask,
} from '@repo/design-system/ui/block-agent-tasks-data';
import type { Task } from '@repo/design-system/ui/block-agent-tasks-data';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

const TaskSchema = Schema.Struct({
  id: Schema.Number,
  title: Schema.String,
  repo: Schema.String,
  branch: Schema.String,
  model: Schema.String,
  age: Schema.Number,
  state: Schema.Literals(['running', 'ready', 'pr', 'merged', 'canceled']),
  op: Schema.Literals(['', 'opening', 'merging']),
  left: Schema.Number,
  pr: Schema.Number,
  adds: Schema.Number,
  dels: Schema.Number,
  files: Schema.Number,
  checks: Schema.Number,
});

export const TasksMessage = UiSchema.TaggedEnum({
  Beat: {},
  Typed: { value: Schema.String },
  Start: {},
  Repo: { value: Schema.String },
  Branch: { value: Schema.String },
  Model: { value: Schema.String },
  Filter: { value: Schema.String },
  Toggle: { id: Schema.Number },
  Cancel: { id: Schema.Number },
  OpenPr: { id: Schema.Number },
  Merge: { id: Schema.Number },
});

export const tasksSpec = {
  name: 'DesignSystemAgentTasks',
  props: Schema.Struct({ beatMs: Schema.Number, className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    tasks: Schema.Array(TaskSchema),
    draft: Schema.String,
    repo: Schema.String,
    branch: Schema.String,
    model: Schema.String,
    filter: Schema.String,
    open: Schema.Array(Schema.Number),
    nextId: Schema.Number,
    nextPr: Schema.Number,
    run: Schema.Number,
    beat: Schema.Number,
    note: Schema.String,
  }),
  message: TasksMessage,
} as const;

export type TasksModel = typeof tasksSpec.model.Type;
type Update = Component.Update<
  TasksModel,
  typeof TasksMessage.Type,
  never,
  typeof tasksSpec.props.Type
>;

const change = (m: TasksModel, id: number, patch: (t: Task) => Task) =>
  m.tasks.map((t) => (t.id === id ? patch(t) : t));

const tick = (t: Task): Task => {
  if (t.op !== '') {
    if (t.left > 1) {
      return { ...t, left: t.left - 1 };
    }
    return { ...t, op: '', left: 0, state: t.op === 'opening' ? 'pr' : 'merged' };
  }
  if (t.state !== 'running') {
    return t;
  }
  return t.age + 1 >= READY_AT ? { ...t, age: READY_AT, state: 'ready' } : { ...t, age: t.age + 1 };
};

export const tasksState = {
  init: (): TasksModel => ({
    tasks: INITIAL,
    draft: '',
    repo: REPOS[0],
    branch: BRANCHES[0],
    model: MODELS[0],
    filter: 'all',
    open: [],
    nextId: 4,
    nextPr: 608,
    run: 0,
    beat: 0,
    note: '',
  }),
  update: ($: Update, m: typeof TasksMessage.Type) => {
    const { model } = $;
    switch (m._tag) {
      case 'Beat': {
        return $.evolve({ tasks: model.tasks.map(tick), beat: model.beat + 1 });
      }
      case 'Typed': {
        return $.evolve({ draft: m.value });
      }
      case 'Start': {
        const title = model.draft.trim();
        if (title === '') {
          return model;
        }
        const created = makeTask(
          model.nextId,
          capitalised(title),
          model.repo,
          model.branch,
          model.model,
          0,
          'running',
        );
        return $.evolve({
          tasks: [created, ...model.tasks],
          draft: '',
          nextId: model.nextId + 1,
          run: model.run + 1,
          note: `Started: ${created.title}.`,
        });
      }
      case 'Repo': {
        return $.evolve({ repo: m.value });
      }
      case 'Branch': {
        return $.evolve({ branch: m.value });
      }
      case 'Model': {
        return $.evolve({ model: m.value });
      }
      case 'Filter': {
        return $.evolve({ filter: m.value });
      }
      case 'Toggle': {
        return $.evolve({
          open: model.open.includes(m.id)
            ? model.open.filter((x) => x !== m.id)
            : [...model.open, m.id],
        });
      }
      case 'Cancel': {
        return $.evolve({
          tasks: change(model, m.id, (t): Task =>
            t.state === 'running' ? { ...t, state: 'canceled' } : t,
          ),
          note: 'Task cancelled.',
        });
      }
      case 'OpenPr': {
        return $.evolve({
          tasks: change(model, m.id, (t): Task =>
            t.state === 'ready' && t.op === ''
              ? { ...t, op: 'opening', left: OP_BEATS, pr: model.nextPr }
              : t,
          ),
          nextPr: model.nextPr + 1,
          run: model.run + 1,
        });
      }
      case 'Merge': {
        return $.evolve({
          tasks: change(model, m.id, (t): Task =>
            t.state === 'pr' && t.op === '' ? { ...t, op: 'merging', left: OP_BEATS } : t,
          ),
          run: model.run + 1,
        });
      }
    }
  },
  /** One beat at a time while a task runs or a pull request opens or merges. When the last one finishes or is cancelled, no further beat comes. */
  subscriptions: ({
    model,
    props,
  }: {
    readonly model: TasksModel;
    readonly props: { readonly beatMs: number };
  }) => [
    beatSubscription(
      'agent-tasks-beat',
      isBusy(model.tasks),
      [model.run, model.beat],
      props.beatMs,
      TasksMessage.Beat(),
    ),
  ],
};
