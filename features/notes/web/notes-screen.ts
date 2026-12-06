import { NoteDrafts } from '@features/notes/model/note-drafts';
import {
  notesDefinition,
  notesContent,
  notesLayers,
  notesLogic,
  NotesMessage,
} from '@features/notes/model/notes';
import { NoteRow } from '@features/notes/web/note-row';
import { SpacesPanel } from '@features/notes/web/spaces-panel';
import { Button } from '@repo/design-system/ui/web/button';
import { List, ListHeader, ListItem, ListNote } from '@repo/design-system/ui/web/list';
import { Screen } from '@repo/design-system/ui/web/screen';
import { TextField } from '@repo/design-system/ui/web/text-field';
import { maxTitleLength } from '@repo/notes/contract/notes';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { VirtualList } from 'effect/ui/kit';

export const NotesScreen = Html.component(notesDefinition)
  .make({
    ...notesLogic,
    view: (h, model) => {
      const { member, space, count, ids, rejection } = notesContent(h.props.spaceId, h.queries);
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
              .attr('aria-label', 'Note creation')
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
                    label: 'Add',
                    small: true,
                    primary: true,
                    onPress: NotesMessage.SubmittedNote(),
                  }),
                ),
              ),
            NoteDrafts(h, {
              view: () =>
                VirtualList(h, {
                  props: { keys: ids, itemSize: 56, initialCount: 10 },
                  view: (list) =>
                    list.viewport(h.div.class('max-h-96 overflow-auto')).children(
                      list.list(List(h).attr('aria-label', 'Notes')).children(
                        list.items.map((index) => {
                          const id = ids[index];
                          return id === undefined
                            ? null
                            : list
                                .item({ element: ListItem(h).key(id), index })
                                .children(NoteRow(h, { key: id, props: { id } }));
                        }),
                      ),
                    ),
                }),
            }),
            rejection &&
              ListNote(h).attr('role', 'alert').class('text-error-fg').children(rejection.reason),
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
