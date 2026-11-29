import { Command, Component, UiSchema } from '@effect/ui';
import { MembershipIds } from '@repo/access/ui/membership-ids';
import { Space } from '@repo/access/ui/space';
import { createNote } from '@repo/notes/contract/notes';
import { NoteIds } from '@repo/notes/ui/note-ids';
import { SpaceNoteCount } from '@repo/notes/ui/space-note-count';
import { ClientSync } from '@repo/sync/ui/client';
import { LastRejection } from '@repo/sync/ui/last-rejection';
import { Effect, Layer, Schema } from 'effect';

export const NotesMessage = UiSchema.TaggedEnum({
  UpdatedTitle: { title: Schema.String },
  SubmittedNote: {},
});

class AddNote extends Command.Service<AddNote>()('notes/AddNote', {
  args: { spaceId: Schema.String, title: Schema.String },
  mode: 'queue',
}) {
  static readonly layer = this.toLayer(
    ClientSync.pipe(
      Effect.map((pool) => (input) => Effect.sync(() => pool.run(createNote, input))),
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

export const notesLogic = {
  init: NotesDef.init(() => ({ title: '' })),
  update: {
    UpdatedTitle: NotesDef.update('UpdatedTitle', ($, { title }) => $.evolve({ title })),
    SubmittedNote: NotesDef.update('SubmittedNote', ($) => {
      const title = $.model.title.trim();
      return title
        ? $.evolve({ title: '' }).run(AddNote.make({ spaceId: $.props.spaceId, title }))
        : $.model;
    }),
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
