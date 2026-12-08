// Scratch probe for bun run pr shots. This branch never merges.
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
import { Alert } from '@repo/design-system/ui/web/alert';
import { Badge } from '@repo/design-system/ui/web/badge';
import { Button } from '@repo/design-system/ui/web/button';
import { Card } from '@repo/design-system/ui/web/card';
import { Empty } from '@repo/design-system/ui/web/empty';
import { List, ListItem } from '@repo/design-system/ui/web/list';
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
        .class('@container')
        .children(
          h.div
            .class('flex flex-col gap-6 @xl:flex-row-reverse @xl:items-start @xl:gap-8')
            .children(
              h.section.class('flex flex-col gap-4 @xl:min-w-0 @xl:flex-1').children(
                h.div.class('flex items-baseline justify-between gap-3').children(
                  h.h1
                    .class('text-heading font-semibold tracking-heading text-fg')
                    .children(space?.name ?? 'General'),
                  count !== undefined &&
                    Badge(h, {
                      label: count === 1 ? '1 note' : `${count} notes`,
                      variant: 'outline',
                      size: 'sm',
                      className: 'tabular-nums',
                    }),
                ),
                !member &&
                  Alert(h, {
                    size: 'sm',
                    description: 'You are not in this space. Join it below to see its notes.',
                  }),
                Card(h, { layout: 'row', size: 'sm' })
                  .attr('aria-label', 'Note creation')
                  .children(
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
                      variant: 'primary',
                      size: 'sm',
                      onPress: NotesMessage.SubmittedNote(),
                    }),
                  ),
                rejection &&
                  Alert(h, {
                    variant: 'destructive',
                    size: 'sm',
                    description: rejection.reason,
                  }),
                NoteDrafts(h, {
                  view: () =>
                    ids.length > 0
                      ? VirtualList(h, {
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
                        })
                      : Empty(h, {
                          title: 'Start writing',
                          description: 'No notes yet. Type a title above, then press Add.',
                        }),
                }),
              ),
              h.aside
                .class('@xl:w-64 @xl:shrink-0')
                .children(SpacesPanel(h, { props: { spaceId: h.props.spaceId } })),
            ),
        );
    },
  })
  .pipe(Component.provide(notesLayers));
