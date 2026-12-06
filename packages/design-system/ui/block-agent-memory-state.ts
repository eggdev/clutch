import { beatSubscription, tokenize } from '@repo/design-system/ui/agent-kit';
import { LEAD, NOTES, SUGGESTION, TODAY } from '@repo/design-system/ui/block-agent-memory-data';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

export const NoteSchema = Schema.Struct({
  id: Schema.Number,
  cat: Schema.String,
  text: Schema.String,
  source: Schema.String,
});

export const MemoryMessage = UiSchema.TaggedEnum({
  Filtered: { cat: Schema.String },
  SearchToggled: {},
  Queried: { value: Schema.String },
  UseMemories: { on: Schema.Boolean },
  UseHistory: { on: Schema.Boolean },
  EditStarted: { id: Schema.Number },
  EditTyped: { value: Schema.String },
  EditSaved: {},
  EditCancelled: {},
  Forgot: { id: Schema.Number },
  Restored: {},
  DraftTyped: { value: Schema.String },
  DraftCategory: { cat: Schema.String },
  Added: {},
  SaveStarted: {},
  Stopped: {},
  Beat: {},
});

export const memorySpec = {
  name: 'DesignSystemAgentMemory',
  props: Schema.Struct({ wordMs: Schema.Number, className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    notes: Schema.Array(NoteSchema),
    nextId: Schema.Number,
    filter: Schema.String,
    searching: Schema.Boolean,
    query: Schema.String,
    useMemories: Schema.Boolean,
    useHistory: Schema.Boolean,
    /** The id of the note being edited, or 0. */
    editing: Schema.Number,
    editText: Schema.String,
    draft: Schema.String,
    draftCat: Schema.String,
    /** The last note forgotten, and where it sat, for Undo. */
    forgotten: Schema.NullOr(Schema.Struct({ note: NoteSchema, index: Schema.Number })),
    status: Schema.String,
    /** Saving today's chat: idle, live, done or stopped. */
    saving: Schema.Literals(['idle', 'live', 'done', 'stopped']),
    tick: Schema.Number,
    run: Schema.Number,
  }),
  message: MemoryMessage,
} as const;

export type MemoryModel = typeof memorySpec.model.Type;
type Model = MemoryModel;
type Update = Component.Update<
  Model,
  typeof MemoryMessage.Type,
  never,
  typeof memorySpec.props.Type
>;

/** The words of the suggested note, and the beats it takes to write it. */
export const suggestionWords = tokenize(SUGGESTION.text);
export const totalBeats = LEAD + suggestionWords.length;

const edit = ($: Update, m: typeof MemoryMessage.Type) => {
  const { model } = $;
  switch (m._tag) {
    case 'EditStarted': {
      return $.evolve({
        editing: m.id,
        editText: model.notes.find((n) => n.id === m.id)?.text ?? '',
      });
    }
    case 'EditSaved': {
      const text = model.editText.trim();
      if (model.editing === 0) {
        return model;
      }
      if (text === '') {
        return $.evolve({ editing: 0, editText: '' });
      }
      return $.evolve({
        notes: model.notes.map((n) => (n.id === model.editing ? { ...n, text } : n)),
        editing: 0,
        editText: '',
        status: `Updated: ${text}`,
      });
    }
    default: {
      return $.evolve({ editing: 0, editText: '' });
    }
  }
};

const forget = ($: Update, id: number) => {
  const { model } = $;
  const index = model.notes.findIndex((n) => n.id === id);
  const note = model.notes[index];
  if (note === undefined) {
    return model;
  }
  return $.evolve({
    notes: model.notes.filter((n) => n.id !== id),
    forgotten: { note, index },
    status: `Forgot: ${note.text}`,
    editing: model.editing === id ? 0 : model.editing,
  });
};

const restore = ($: Update) => {
  const { model } = $;
  if (model.forgotten === null) {
    return model;
  }
  const next = [...model.notes];
  next.splice(Math.min(model.forgotten.index, next.length), 0, model.forgotten.note);
  return $.evolve({
    notes: next,
    forgotten: null,
    status: `Restored: ${model.forgotten.note.text}`,
  });
};

const add = ($: Update) => {
  const { model } = $;
  const text = model.draft.trim();
  if (text === '') {
    return model;
  }
  return $.evolve({
    notes: [...model.notes, { id: model.nextId, cat: model.draftCat, text, source: TODAY }],
    nextId: model.nextId + 1,
    draft: '',
    forgotten: null,
    status: `Saved: ${text}`,
  });
};

const beat = ($: Update) => {
  const { model } = $;
  if (model.saving !== 'live') {
    return model;
  }
  const tick = model.tick + 1;
  if (tick < totalBeats) {
    return $.evolve({ tick });
  }
  return $.evolve({
    saving: 'done',
    tick: totalBeats,
    notes: [
      ...model.notes,
      { id: model.nextId, cat: SUGGESTION.cat, text: SUGGESTION.text, source: "From today's chat" },
    ],
    nextId: model.nextId + 1,
    forgotten: null,
    status: `Saved: ${SUGGESTION.text}`,
  });
};

const view = (
  $: Update,
  m: Extract<
    typeof MemoryMessage.Type,
    { _tag: 'Filtered' | 'SearchToggled' | 'Queried' | 'UseMemories' | 'UseHistory' }
  >,
) => {
  const { model } = $;
  switch (m._tag) {
    case 'Filtered': {
      return $.evolve({ filter: m.cat });
    }
    case 'SearchToggled': {
      return $.evolve({ searching: !model.searching, query: '' });
    }
    case 'Queried': {
      return $.evolve({ query: m.value });
    }
    case 'UseMemories': {
      return $.evolve({
        useMemories: m.on,
        status: m.on ? 'Fern will use your saved notes.' : 'Fern will not use your saved notes.',
      });
    }
    case 'UseHistory': {
      return $.evolve({
        useHistory: m.on,
        status: m.on
          ? 'Fern can suggest notes from chats.'
          : 'Fern will not suggest notes from chats.',
      });
    }
  }
};

const run = (
  $: Update,
  m: Extract<typeof MemoryMessage.Type, { _tag: 'SaveStarted' | 'Stopped' }>,
) => {
  const { model } = $;
  if (m._tag === 'SaveStarted') {
    return model.saving === 'live' || !model.useHistory
      ? model
      : $.evolve({ saving: 'live', tick: 0, run: model.run + 1, status: '' });
  }
  return model.saving === 'live'
    ? $.evolve({ saving: 'stopped', status: 'Stopped. Nothing was saved.' })
    : model;
};

export const memoryState = {
  init: (): Model => ({
    notes: NOTES,
    nextId: 8,
    filter: 'All',
    searching: false,
    query: '',
    useMemories: true,
    useHistory: true,
    editing: 0,
    editText: '',
    draft: '',
    draftCat: 'Preferences',
    forgotten: null,
    status: '',
    saving: 'idle',
    tick: 0,
    run: 0,
  }),
  update: ($: Update, m: typeof MemoryMessage.Type) => {
    switch (m._tag) {
      case 'Filtered':
      case 'SearchToggled':
      case 'Queried':
      case 'UseMemories':
      case 'UseHistory': {
        return view($, m);
      }
      case 'EditStarted':
      case 'EditSaved':
      case 'EditCancelled': {
        return edit($, m);
      }
      case 'EditTyped': {
        return $.evolve({ editText: m.value });
      }
      case 'Forgot': {
        return forget($, m.id);
      }
      case 'Restored': {
        return restore($);
      }
      case 'DraftTyped': {
        return $.evolve({ draft: m.value });
      }
      case 'DraftCategory': {
        return $.evolve({ draftCat: m.cat });
      }
      case 'Added': {
        return add($);
      }
      case 'SaveStarted':
      case 'Stopped': {
        return run($, m);
      }
      case 'Beat': {
        return beat($);
      }
    }
  },
  /** One word at a time while today's chat is written into a note. Stop or Escape ends the run. */
  subscriptions: ({
    model,
    props,
  }: {
    readonly model: Model;
    readonly props: { readonly wordMs: number };
  }) => [
    beatSubscription(
      'agent-memory-beat',
      model.saving === 'live',
      [model.run, model.tick],
      props.wordMs,
      MemoryMessage.Beat(),
    ),
  ],
};
