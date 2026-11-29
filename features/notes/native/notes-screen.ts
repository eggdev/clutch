import type { Router } from '@effect/ui';
import { Component } from '@effect/ui';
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
import { Button, List, ListItem, Screen, Text, TextField } from '@repo/design-system/ui/native';
import { nativeThemeReads } from '@repo/design-system/ui/native-theme';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { maxTitleLength } from '@repo/notes/contract/notes';
import type { ClientSync } from '@repo/sync/ui/client';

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
      const colors = h.reads.theme;
      const { member, space, count, ids, rejection } = notesContent(h.props.spaceId, h.queries);
      return Screen(h, colors).children(
        h.view.style({ padding: 16, gap: 12 }).children(
          Text(h, colors)
            .prop('role', 'heading')
            .prop('accessibilityLevel', 1)
            .style({ fontSize: 28, fontWeight: '600' })
            .children(space?.name ?? 'General'),
          count !== undefined &&
            Text(h, colors).children(count === 1 ? '1 note' : `${count} notes`),
          !member &&
            Text(h, colors).children('You are not in this space. Join it below to see its notes.'),
          List(h, colors).children(
            ListItem(h, colors).children(
              TextField(h, colors, {
                label: 'New note',
                value: model.title,
                maxLength: maxTitleLength,
                onUpdate: (title) => NotesMessage.UpdatedTitle({ title }),
              }).on('submit', NotesMessage.SubmittedNote()),
              Button(h, colors, {
                label: 'Add',
                primary: true,
                onPress: NotesMessage.SubmittedNote(),
              }),
            ),
          ),
          rejection &&
            Text(h, colors)
              .prop('role', 'alert')
              .style({ color: colors.danger })
              .children(rejection.reason),
          ids.length === 0 &&
            Text(h, colors).children('No notes yet. Type a title above, then press Add.'),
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
                            .item({ element: ListItem(h, colors).key(id), index })
                            .children(NoteRow(h, { key: id, props: { id } }));
                    }),
                    h.view
                      .style({ padding: 16 })
                      .children(SpacesPanel(h, { props: { spaceId: h.props.spaceId } })),
                  ),
            }),
        }),
      );
    },
  })
  .pipe(Component.provide(notesLayers));
