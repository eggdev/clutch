import { VirtualList } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { NoteDrafts } from '@features/notes/model/note-drafts';
import {
  notesDefinition,
  notesContent,
  notesLayers,
  notesLogic,
  NotesMessage,
} from '@features/notes/model/notes';
import { NoteRow } from '@features/notes/native/note-row';
import { SpacesPanel } from '@features/notes/native/spaces-panel';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Alert } from '@repo/design-system/ui/native/alert';
import { Button } from '@repo/design-system/ui/native/button';
import { Heading } from '@repo/design-system/ui/native/heading';
import { List, ListHeader, ListItem, ListNote, ListRow } from '@repo/design-system/ui/native/list';
import { Screen } from '@repo/design-system/ui/native/screen';
import { TextField } from '@repo/design-system/ui/native/text-field';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Muted } from '@repo/design-system/ui/native/typography';
import { maxTitleLength } from '@repo/notes/contract/notes';
import type { ClientSync } from '@repo/sync/ui/client';
import type { Router } from 'effect/ui';
import { Component } from 'effect/ui';

export const NotesScreen = Native.component({ ...notesDefinition, reads: nativeThemeReads })
  .make({
    ...notesLogic,
    view: (
      h,
      model,
    ): Native.ViewElement<
      typeof NotesMessage.Type,
      ClientSync | Router.Router | Component.Shared<'NativeThemeProvider'>,
      Native.ViewEvents,
      'safeArea'
    > => {
      const { member, space, count, ids, rejection } = notesContent(h.props.spaceId, h.queries);
      return Screen(h).children(
        h.view
          .style({ padding: nativeMetrics.spacing * 4, gap: nativeMetrics.spacing * 3 })
          .children(
            ListHeader(h).children(
              Heading(h).children(space?.name ?? 'General'),
              count !== undefined && Muted(h).children(count === 1 ? '1 note' : `${count} notes`),
            ),
            !member &&
              ListNote(h).children('You are not in this space. Join it below to see its notes.'),
            List(h).children(
              ListItem(h).children(
                TextField(h, {
                  label: 'New note',
                  value: model.title,
                  maxLength: maxTitleLength,
                  onUpdate: (title) => NotesMessage.UpdatedTitle({ title }),
                }).on('submit', NotesMessage.SubmittedNote()),
                Button(h, {
                  label: 'Add',
                  variant: 'primary',
                  onPress: NotesMessage.SubmittedNote(),
                }),
              ),
            ),
            rejection &&
              Alert(h, { variant: 'destructive', size: 'sm', description: rejection.reason }),
            ids.length === 0 &&
              ListNote(h).children('No notes yet. Type a title above, then press Add.'),
          ),
        NoteDrafts(h, {
          view: () =>
            VirtualList(h, {
              props: {
                count: ids.length,
                itemSize: nativeMetrics.rowHeight,
                measure: false,
                initialCount: 10,
              },
              view: (list) =>
                list
                  .list(h.scroll.prop('keyboardShouldPersistTaps', 'handled').style({ flex: 1 }))
                  .children(
                    list.items.map((index) => {
                      const id = ids[index];
                      return id === undefined
                        ? null
                        : list
                            .item({
                              element: ListRow(h, {
                                first: index === 0,
                                last: index === ids.length - 1,
                              }).key(id),
                              index,
                            })
                            .children(NoteRow(h, { key: id, props: { id } }));
                    }),
                    h.view
                      .style({ padding: nativeMetrics.spacing * 4 })
                      .children(SpacesPanel(h, { props: { spaceId: h.props.spaceId } })),
                  ),
            }),
        }),
      );
    },
  })
  .pipe(Component.provide(notesLayers));
