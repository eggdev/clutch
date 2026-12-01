import { Component } from '@effect/ui';
import * as Native from '@effect/ui-native/Native';
import {
  CreateSpace,
  spacesDefinition,
  spacesLayers,
  spacesLogic,
  SpacesMessage,
} from '@features/notes/model/spaces';
import { SpaceRow } from '@features/notes/native/space-row';
import { generalSpaceId, maxSpaceNameLength } from '@repo/access/contract/access';
import { Button, List, ListItem, Text, TextField } from '@repo/design-system/ui/native';
import { nativeThemeReads } from '@repo/design-system/ui/native-theme';
import { AsyncResult } from 'effect/reactivity';

export const SpacesPanel = Native.component({ ...spacesDefinition, reads: nativeThemeReads })
  .make({
    ...spacesLogic,
    view: (h, model) => {
      const colors = h.reads.theme;
      const pending =
        h.isRunning(CreateSpace) ||
        (AsyncResult.isSuccess(h.queries.pending) && h.queries.pending.value);
      return h.view
        .prop('accessibilityLabel', 'Spaces')
        .style({ gap: 12 })
        .children(
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 16,
            })
            .children(
              Text(h, colors).style({ fontSize: 20, fontWeight: '600' }).children('Spaces'),
              !model.naming &&
                Button(h, colors, {
                  label: pending ? 'Creating…' : 'New space',
                  disabled: pending,
                  onPress: SpacesMessage.ClickedNewSpace(),
                }),
            ),
          List(h, colors).children(
            ListItem(h, colors).children(
              Text(h, colors).style({ flex: 1 }).children('General'),
              Button(h, colors, {
                label: 'Open',
                disabled: h.props.spaceId === generalSpaceId,
                onPress: SpacesMessage.ClickedOpen({ spaceId: generalSpaceId }),
              }),
            ),
            AsyncResult.isSuccess(h.queries.spaces) &&
              h.queries.spaces.value.map((id) =>
                SpaceRow(h, { key: id, props: { id, current: id === h.props.spaceId } }),
              ),
            model.naming &&
              ListItem(h, colors)
                .style({ flexWrap: 'wrap', paddingVertical: 8 })
                .children(
                  TextField(h, colors, {
                    label: 'Space name',
                    value: model.name,
                    maxLength: maxSpaceNameLength,
                    onUpdate: (name) => SpacesMessage.UpdatedName({ name }),
                  })
                    .prop('autoFocus', true)
                    .on('submit', SpacesMessage.SubmittedSpace()),
                  Button(h, colors, { label: 'Cancel', onPress: SpacesMessage.CancelledNaming() }),
                  Button(h, colors, { label: 'Create', onPress: SpacesMessage.SubmittedSpace() }),
                ),
          ),
        );
    },
  })
  .pipe(Component.provide(spacesLayers));
