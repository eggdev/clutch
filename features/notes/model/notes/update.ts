import * as Commands from '@features/notes/model/notes/commands';
import * as Definition from '@features/notes/model/notes/definition';
import type { Context } from '@features/notes/model/notes/definition';
import * as Init from '@features/notes/model/notes/init';
import { Array, Option } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Command } from 'effect/ui';

function findNote($: Context, id: string) {
  const { notes } = $.queries;
  return AsyncResult.isSuccess(notes) &&
    notes.value.available &&
    notes.value.actorKey === $.model.actorKey
    ? Array.findFirst(notes.value.rows, (note) => note.id === id).pipe(Option.getOrUndefined)
    : undefined;
}

function openRecord($: Context, id: string, mode: 'detail' | 'more' | 'edit' | 'delete') {
  const note = findNote($, id);
  if (!note || $.model.tab !== 'notes' || !['list', 'detail', 'more'].includes($.model.mode)) {
    return $.model;
  }
  const title = mode === 'edit' ? note.title : '';
  return $.evolve({
    mode,
    title,
    original: title,
    selectedId: id,
    returnTo: $.model.mode === 'detail' ? 'detail' : $.model.returnTo,
    refused: false,
  });
}

/** A refusal arriving during a different edit waits until that draft is safe. */
function recover($: Context, failures: ReadonlyArray<typeof Commands.Change.Type>) {
  const [change, ...rest] = failures;
  if (!change) {
    return { ...Definition.closed, failures: rest };
  }
  const selectedId = change.kind === 'new' ? '' : change.id;
  const title = change.kind === 'delete' ? '' : change.title;
  const original = change.kind === 'edit' ? (findNote($, selectedId)?.title ?? '') : '';
  return {
    ...Definition.closed,
    mode: change.kind,
    selectedId,
    title,
    original,
    refused: true,
    failures: rest,
  };
}

function leave($: Context) {
  if (
    $.model.returnTo === 'detail' &&
    $.model.mode !== 'detail' &&
    findNote($, $.model.selectedId)
  ) {
    return $.evolve({ ...Definition.closed, mode: 'detail', selectedId: $.model.selectedId });
  }
  return $.evolve(recover($, $.model.failures));
}

function cancel($: Context) {
  if ($.model.mode === 'discard') {
    return $.evolve({ mode: $.model.selectedId ? 'edit' : 'new' });
  }
  if (($.model.mode === 'edit' || $.model.mode === 'new') && $.model.title !== $.model.original) {
    return $.evolve({ mode: 'discard' });
  }
  return leave($);
}

function write($: Context, change: typeof Commands.Change.Type) {
  const { revision, failures, actorKey } = $.model;
  if (actorKey === null) {
    return $.model;
  }
  return $.evolve(recover($, failures)).run(
    Commands.WriteNote.make({ spaceId: $.props.spaceId, change, actorKey }).pipe(
      Command.map((rejected) =>
        Definition.NotesMessage.SettledWrite({ change, rejected, revision }),
      ),
    ),
  );
}

function submit($: Context) {
  if (
    Definition.collectionState($.queries, $.model) !== 'ready' ||
    !Definition.canSave($.model, findNote($, $.model.selectedId))
  ) {
    return $.model;
  }
  const title = $.model.title.trim();
  return write(
    $,
    $.model.mode === 'new'
      ? { kind: 'new', title }
      : { kind: 'edit', id: $.model.selectedId, title },
  );
}

function confirmDelete($: Context) {
  return $.model.mode === 'delete' && findNote($, $.model.selectedId)
    ? write($, { kind: 'delete', id: $.model.selectedId })
    : $.model;
}

export const update = {
  LoadedSpace: (
    $: Context,
    { loaded, revision }: typeof Definition.NotesMessage.cases.LoadedSpace.Type,
  ) =>
    $.model.load === 'unavailable' || $.model.revision !== revision
      ? $.model
      : $.evolve({ load: loaded ? 'loaded' : 'failed' }),

  ReceivedRows: (
    $: Context,
    { available, actorKey }: typeof Definition.NotesMessage.cases.ReceivedRows.Type,
  ) => {
    const changedActor = $.model.actorKey !== null && $.model.actorKey !== actorKey;
    if (!available || changedActor) {
      const nextRevision = $.model.revision + 1;
      const next = $.evolve({
        ...Init.initial,
        actorKey,
        tab: changedActor ? 'notes' : $.model.tab,
        load: available ? 'waiting' : 'unavailable',
        revision: nextRevision,
      });
      return available ? next.run(Init.load($.props.spaceId, nextRevision)) : next;
    }
    if ($.model.load === 'unavailable') {
      return $.evolve({ load: 'waiting' }).run(Init.load($.props.spaceId, $.model.revision));
    }
    if ($.model.actorKey === null) {
      return $.evolve({ actorKey });
    }
    if (!$.model.selectedId) {
      return $.model;
    }
    const note = findNote($, $.model.selectedId);
    const pristine = $.model.title === $.model.original;
    if (!note && pristine) {
      return $.evolve(recover($, $.model.failures));
    }
    return note && pristine && $.model.mode === 'edit'
      ? $.evolve({ original: note.title, title: note.title })
      : $.model;
  },

  ChangedTab: ($: Context, { tab }: typeof Definition.NotesMessage.cases.ChangedTab.Type) => {
    if ($.model.mode !== 'list') {
      return $.model;
    }
    return tab === 'notes' && $.model.failures.length > 0
      ? $.evolve({ tab, ...recover($, $.model.failures) })
      : $.evolve({ tab });
  },

  ChangedPage: ($: Context, { page }: typeof Definition.NotesMessage.cases.ChangedPage.Type) =>
    $.evolve({ page: Math.max(0, Math.floor(page)) }),

  OpenedSearch: ($: Context) =>
    $.model.searchOpen
      ? $.model
      : $.evolve({ searchOpen: true, previousQuery: $.model.query, previousPage: $.model.page }),

  UpdatedQuery: ($: Context, { query }: typeof Definition.NotesMessage.cases.UpdatedQuery.Type) =>
    $.evolve({ query, page: 0 }),

  CancelledSearch: ($: Context) =>
    $.evolve({ query: $.model.previousQuery, page: $.model.previousPage, searchOpen: false }),

  OpenedNote: ($: Context, { id }: typeof Definition.NotesMessage.cases.OpenedNote.Type) =>
    openRecord($, id, 'detail'),

  ClickedMore: ($: Context, { id }: typeof Definition.NotesMessage.cases.ClickedMore.Type) =>
    openRecord($, id, 'more'),

  ClickedEdit: ($: Context, { id }: typeof Definition.NotesMessage.cases.ClickedEdit.Type) =>
    openRecord($, id, 'edit'),

  ClickedDelete: ($: Context, { id }: typeof Definition.NotesMessage.cases.ClickedDelete.Type) =>
    openRecord($, id, 'delete'),

  ClickedNew: ($: Context) =>
    $.model.tab === 'notes' &&
    $.model.mode === 'list' &&
    Definition.collectionState($.queries, $.model) === 'ready'
      ? $.evolve({ ...Definition.closed, mode: 'new' })
      : $.model,

  UpdatedTitle: ($: Context, { title }: typeof Definition.NotesMessage.cases.UpdatedTitle.Type) =>
    $.model.mode === 'new' || $.model.mode === 'edit'
      ? $.evolve({ title, refused: false })
      : $.model,

  SubmittedNote: submit,

  ConfirmedDelete: confirmDelete,

  ClickedClose: cancel,

  CancelledAction: cancel,

  DiscardedDraft: ($: Context) => ($.model.mode === 'discard' ? leave($) : $.model),

  Retried: ($: Context) => {
    if (Definition.collectionState($.queries, $.model) === 'error') {
      return $.evolve({ load: 'waiting' }).run(Init.load($.props.spaceId, $.model.revision));
    }
    if (!$.model.refused) {
      return $.model;
    }
    return $.model.mode === 'delete' ? confirmDelete($) : submit($);
  },

  SettledWrite: (
    $: Context,
    { change, revision, rejected }: typeof Definition.NotesMessage.cases.SettledWrite.Type,
  ) => {
    if (!rejected || revision !== $.model.revision) {
      return $.model;
    }
    const failures = Array.append($.model.failures, change);
    return $.model.tab === 'notes' && $.model.mode === 'list'
      ? $.evolve(recover($, failures))
      : $.evolve({ failures });
  },
};
