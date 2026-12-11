import * as Access from '@repo/access/contract/access';
import { MembershipIds } from '@repo/access/ui/membership-ids';
import { Space } from '@repo/access/ui/space';
import type { Update } from '@repo/application/ui/update';
import * as Notes from '@repo/notes/contract/notes';
import { NoteIds } from '@repo/notes/ui/note-ids';
import { SpaceNoteCount } from '@repo/notes/ui/space-note-count';
import * as Client from '@repo/sync/ui/client';
import { LastRejection } from '@repo/sync/ui/last-rejection';
import { Effect, Layer, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Command, Component, UiSchema } from 'effect/ui';

export const NotesMessage = UiSchema.TaggedEnum({
  UpdatedTitle: { title: Schema.String },
  SubmittedNote: {},
});

class AddNote extends Command.Service<AddNote>()('notes/AddNote', {
  args: { spaceId: Schema.String, title: Schema.String },
  mode: 'queue',
}) {
  static readonly layer = this.toLayer(
    Client.ClientSync.pipe(
      Effect.map((pool) => (input) => Effect.sync(() => pool.run(Notes.createNote, input))),
    ),
  );
}

export const notesDefinition = {
  name: 'NotesScreen',
  props: Schema.Struct({ spaceId: Schema.String }),
  model: Schema.Struct({ title: Schema.String }),
  message: NotesMessage,
  queries: {
    notes: {
      query: NoteIds,
      args: ({ props }: { props: { spaceId: string } }) => ({ spaceId: props.spaceId }),
    },
    space: {
      query: Space,
      args: ({ props }: { props: { spaceId: string } }) => ({ id: props.spaceId }),
    },
    membership: {
      query: MembershipIds,
      args: ({ props }: { props: { spaceId: string } }) => ({ spaceId: props.spaceId }),
    },
    count: {
      query: SpaceNoteCount,
      args: ({ props }: { props: { spaceId: string } }) => ({ spaceId: props.spaceId }),
    },
    rejection: { query: LastRejection, args: () => ({}) },
  },
};

const NotesDef = Component.define(notesDefinition);

export function notesContent(
  spaceId: string,
  queries: Component.Helper<typeof NotesDef>['queries'],
) {
  return {
    member:
      spaceId === Access.generalSpaceId ||
      (AsyncResult.isSuccess(queries.membership) && queries.membership.value.length > 0),
    space: AsyncResult.isSuccess(queries.space) ? queries.space.value : undefined,
    count: AsyncResult.isSuccess(queries.count) ? queries.count.value?.noteCount : undefined,
    ids: AsyncResult.isSuccess(queries.notes) ? queries.notes.value : [],
    rejection: AsyncResult.isSuccess(queries.rejection) ? queries.rejection.value : undefined,
  };
}

export const notesLogic = {
  init: NotesDef.init(() => ({ title: '' })),
  update: {
    UpdatedTitle: (
      $: Update<typeof NotesDef>,
      { title }: typeof NotesMessage.cases.UpdatedTitle.Type,
    ) => $.evolve({ title }),
    SubmittedNote: ($: Update<typeof NotesDef>) => {
      const title = $.model.title.trim();
      return title
        ? $.evolve({ title: '' }).run(AddNote.make({ spaceId: $.props.spaceId, title }))
        : $.model;
    },
  },
};

export const notesLayers = Layer.mergeAll(
  AddNote.layer,
  NoteIds.layer,
  Space.layer,
  MembershipIds.layer,
  SpaceNoteCount.layer,
  LastRejection.layer,
);
