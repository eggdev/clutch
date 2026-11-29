import { Component } from '@effect/ui';
import * as Native from '@effect/ui-native/Native';
import {
  notesDefinition,
  notesLayers,
  notesLogic,
  NotesMessage,
} from '@features/notes/model/notes';
import { NoteRow } from '@features/notes/native/note-row';
import { SpacesPanel } from '@features/notes/native/spaces-panel';
import { generalSpaceId } from '@repo/access/contract/access';
import { Button, List, ListItem, Screen, Text, TextField } from '@repo/design-system/ui/native';
import { nativeThemeReads } from '@repo/design-system/ui/native-theme';
import { maxTitleLength } from '@repo/notes/contract/notes';
import { AsyncResult } from 'effect/reactivity';

export const NotesScreen = Native.component({ ...notesDefinition, reads: nativeThemeReads })
  .make({
    ...notesLogic,
    view: (h, model) => {
      const colors = h.reads.theme;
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
      return Screen(h, colors).children(
        h.scroll
          .prop('keyboardShouldPersistTaps', 'handled')
          .style({ flex: 1 })
          .children(
            h.view.style({ gap: 24, padding: 16 }).children(
              h.view.style({ gap: 12 }).children(
                Text(h, colors)
                  .prop('role', 'heading')
                  .prop('accessibilityLevel', 1)
                  .style({ fontSize: 28, fontWeight: '600' })
                  .children(space?.name ?? 'General'),
                count !== undefined &&
                  Text(h, colors).children(count === 1 ? '1 note' : `${count} notes`),
                !member &&
                  Text(h, colors).children(
                    'You are not in this space. Join it below to see its notes.',
                  ),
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
                  ids.map((id) => NoteRow(h, { key: id, props: { id } })),
                ),
                rejection &&
                  Text(h, colors)
                    .prop('role', 'alert')
                    .style({ color: colors.danger })
                    .children(rejection.reason),
                ids.length === 0 &&
                  Text(h, colors).children('No notes yet. Type a title above, then press Add.'),
              ),
              SpacesPanel(h, { props: { spaceId: h.props.spaceId } }),
            ),
          ),
      );
    },
  })
  .pipe(Component.provide(notesLayers));
