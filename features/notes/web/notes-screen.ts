import { Component } from '@effect/ui';
import { Html } from '@effect/ui/html';
import {
  notesDefinition,
  notesLayers,
  notesLogic,
  NotesMessage,
} from '@features/notes/model/notes';
import { NoteRow } from '@features/notes/web/note-row';
import { SpacesPanel } from '@features/notes/web/spaces-panel';
import { generalSpaceId } from '@repo/access/contract/access';
import {
  Button,
  List,
  ListHeader,
  ListItem,
  ListNote,
  Screen,
  TextField,
} from '@repo/design-system/ui/web';
import { maxTitleLength } from '@repo/notes/contract/notes';
import { AsyncResult } from 'effect/reactivity';

export const NotesScreen = Html.component(notesDefinition)
  .make({
    ...notesLogic,
    view: (h, model) => {
      const member =
        h.props.spaceId === generalSpaceId ||
        (AsyncResult.isSuccess(h.queries.membership) && h.queries.membership.value.length > 0);
      const space = AsyncResult.isSuccess(h.queries.space) ? h.queries.space.value : undefined;
      const count = AsyncResult.isSuccess(h.queries.count)
        ? h.queries.count.value?.noteCount
        : undefined;
      const ids = AsyncResult.isSuccess(h.queries.notes) ? h.queries.notes.value : [];
      const rejection = AsyncResult.isSuccess(h.queries.rejection)
        ? h.queries.rejection.value
        : undefined;
      return Screen(h)
        .class('desktop:flex-row-reverse desktop:items-start desktop:gap-8')
        .children(
          h.section.class('flex flex-col gap-3 desktop:min-w-0 desktop:flex-1').children(
            ListHeader(h).children(
              h.h1.class('text-heading font-semibold').children(space?.name ?? 'General'),
              count !== undefined &&
                h.p
                  .class('text-caption text-fg-muted')
                  .children(count === 1 ? '1 note' : `${count} notes`),
            ),
            !member &&
              ListNote(h)
                .attr('role', 'status')
                .children('You are not in this space. Join it below to see its notes.'),
            List(h)
              .attr('aria-label', 'Notes')
              .children(
                ListItem(h).children(
                  TextField(h, {
                    label: 'New note',
                    value: model.title,
                    maxLength: maxTitleLength,
                    onUpdate: (title) => NotesMessage.UpdatedTitle({ title }),
                  }).on('keydown', ({ key }) =>
                    key === 'Enter' ? NotesMessage.SubmittedNote() : undefined,
                  ),
                  Button(h, {
                    small: true,
                    primary: true,
                    onPress: NotesMessage.SubmittedNote(),
                  }).children('Add'),
                ),
                ids.map((id) => NoteRow(h, { key: id, props: { id } })),
              ),
            rejection &&
              ListNote(h).attr('role', 'alert').class('text-danger').children(rejection.reason),
            ids.length === 0 &&
              ListNote(h).children('No notes yet. Type a title above, then press Add.'),
          ),
          h.aside
            .class('desktop:w-56 desktop:shrink-0')
            .children(SpacesPanel(h, { props: { spaceId: h.props.spaceId } })),
        );
    },
  })
  .pipe(Component.provide(notesLayers));
