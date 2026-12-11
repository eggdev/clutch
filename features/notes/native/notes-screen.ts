import { VirtualList } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as ModelNoteDrafts from '@features/notes/model/note-drafts';
import * as Notes from '@features/notes/model/notes';
import { NoteRow } from '@features/notes/native/note-row';
import { SpacesPanel } from '@features/notes/native/spaces-panel';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import { heading } from '@repo/design-system/ui/native/heading';
import * as NativeList from '@repo/design-system/ui/native/list';
import { screen } from '@repo/design-system/ui/native/screen';
import { textField } from '@repo/design-system/ui/native/text-field';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as ContractNotes from '@repo/notes/contract/notes';
import type { ClientSync } from '@repo/sync/ui/client';
import type { Router } from 'effect/ui';
import { Component } from 'effect/ui';

export const NotesScreen = Native.component({
  ...Notes.notesDefinition,
  reads: Theme.nativeThemeReads,
})
  .make({
    ...Notes.notesLogic,
    view: (
      h,
      model,
    ): Native.ViewElement<
      typeof Notes.NotesMessage.Type,
      ClientSync | Router.Router | Component.Shared<'NativeThemeProvider'>,
      Native.ViewEvents,
      'safeArea'
    > => {
      const { member, space, count, ids, rejection } = Notes.notesContent(
        h.props.spaceId,
        h.queries,
      );
      return screen(h).children(
        h.view
          .style({
            padding: NativeTokens.nativeMetrics.spacing * 4,
            gap: NativeTokens.nativeMetrics.spacing * 3,
          })
          .children(
            NativeList.listHeader(h).children(
              heading(h).children(space?.name ?? 'General'),
              count !== undefined &&
                Typography.muted(h).children(count === 1 ? '1 note' : `${count} notes`),
            ),
            !member &&
              NativeList.listNote(h).children(
                'You are not in this space. Join it below to see its notes.',
              ),
            NativeList.list(h).children(
              NativeList.listItem(h).children(
                textField(h, {
                  label: 'New note',
                  value: model.title,
                  maxLength: ContractNotes.maxTitleLength,
                  onUpdate: (title) => Notes.NotesMessage.UpdatedTitle({ title }),
                }).on('submit', Notes.NotesMessage.SubmittedNote()),
                button(h, {
                  label: 'Add',
                  variant: 'primary',
                  onPress: Notes.NotesMessage.SubmittedNote(),
                }),
              ),
            ),
            rejection &&
              NativeAlert.alert(h, {
                variant: 'destructive',
                size: 'sm',
                description: rejection.reason,
              }),
            ids.length === 0 &&
              NativeList.listNote(h).children('No notes yet. Type a title above, then press Add.'),
          ),
        ModelNoteDrafts.NoteDrafts(h, {
          view: () =>
            VirtualList(h, {
              props: {
                count: ids.length,
                itemSize: NativeTokens.nativeMetrics.rowHeight,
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
                              element: NativeList.listRow(h, {
                                first: index === 0,
                                last: index === ids.length - 1,
                              }).key(id),
                              index,
                            })
                            .children(NoteRow(h, { key: id, props: { id } }));
                    }),
                    h.view
                      .style({ padding: NativeTokens.nativeMetrics.spacing * 4 })
                      .children(SpacesPanel(h, { props: { spaceId: h.props.spaceId } })),
                  ),
            }),
        }),
      );
    },
  })
  .pipe(Component.provide(Notes.notesLayers));
