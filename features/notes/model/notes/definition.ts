import * as Commands from '@features/notes/model/notes/commands';
import type { Update } from '@repo/application/ui/update';
import * as Notes from '@repo/notes/contract/notes';
import { NoteRows } from '@repo/notes/ui/note-rows';
import { Array, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Component, UiSchema } from 'effect/ui';

const Tab = Schema.Literals(['notes', 'spaces']);
const Mode = Schema.Literals(['list', 'detail', 'more', 'edit', 'new', 'delete', 'discard']);

export const NotesMessage = UiSchema.TaggedEnum({
  ChangedTab: { tab: Tab },
  ChangedPage: { page: Schema.Number },
  OpenedSearch: {},
  CancelledSearch: {},
  UpdatedQuery: { query: Schema.String },
  OpenedNote: { id: Schema.String },
  ClickedMore: { id: Schema.String },
  ClickedEdit: { id: Schema.String },
  ClickedNew: {},
  UpdatedTitle: { title: Schema.String },
  SubmittedNote: {},
  ClickedDelete: { id: Schema.String },
  ConfirmedDelete: {},
  ClickedClose: {},
  CancelledAction: {},
  DiscardedDraft: {},
  Retried: {},
  LoadedSpace: { loaded: Schema.Boolean },
  ReceivedRows: { available: Schema.Boolean },
  SettledWrite: { change: Commands.Change, rejected: Schema.Boolean, revision: Schema.Number },
});

const Model = Schema.Struct({
  tab: Tab,
  query: Schema.String,
  page: Schema.Number,
  searchOpen: Schema.Boolean,
  previousQuery: Schema.String,
  previousPage: Schema.Number,
  mode: Mode,
  returnTo: Schema.Literals(['list', 'detail']),
  selectedId: Schema.String,
  title: Schema.String,
  original: Schema.String,
  load: Schema.Literals(['waiting', 'loaded', 'failed', 'unavailable']),
  pendingCount: Schema.Number,
  revision: Schema.Number,
  refused: Schema.Boolean,
  failures: Schema.Array(Commands.Change),
});
export type NotesModel = typeof Model.Type;

export const notesDefinition = {
  name: 'NotesScreen',
  props: Schema.Struct({
    spaceId: Schema.String,
    name: Schema.optional(Schema.String),
    destinations: Schema.optional(
      Schema.Array(Schema.Struct({ label: Schema.String, href: Schema.String })),
    ),
  }),
  model: Model,
  message: NotesMessage,
  queries: {
    notes: {
      query: NoteRows,
      args: ({ props }: { props: { spaceId: string } }) => ({ spaceId: props.spaceId }),
      onChange: (result: AsyncResult.AsyncResult<{ readonly available: boolean }, unknown>) =>
        AsyncResult.isSuccess(result)
          ? NotesMessage.ReceivedRows({ available: result.value.available })
          : undefined,
    },
  },
};

export const NotesDef = Component.define(notesDefinition);
export type Context = Update<typeof NotesDef>;
export type Queries = Component.Helper<typeof NotesDef>['queries'];

export function collectionState(
  queries: Queries,
  model: NotesModel,
): 'loading' | 'ready' | 'error' | 'unavailable' {
  if (AsyncResult.isFailure(queries.notes)) {
    return 'error';
  }
  if (!AsyncResult.isSuccess(queries.notes)) {
    return 'loading';
  }
  if (!queries.notes.value.available) {
    return 'unavailable';
  }
  if (model.load === 'loaded' || Array.isReadonlyArrayNonEmpty(queries.notes.value.rows)) {
    return 'ready';
  }
  return model.load === 'failed' ? 'error' : 'loading';
}

export function canSave(model: NotesModel, selected: Notes.Note | undefined) {
  const title = model.title.trim();
  return (
    title !== '' &&
    model.title.length <= Notes.maxTitleLength &&
    (model.mode === 'new' ||
      (model.mode === 'edit' && selected !== undefined && title !== selected.title))
  );
}
