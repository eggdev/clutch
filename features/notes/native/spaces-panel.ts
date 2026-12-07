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
import { Button } from '@repo/design-system/ui/native/button';
import { Heading } from '@repo/design-system/ui/native/heading';
import { List, ListHeader, ListItem } from '@repo/design-system/ui/native/list';
import { Text } from '@repo/design-system/ui/native/text';
import { TextField } from '@repo/design-system/ui/native/text-field';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { AsyncResult } from 'effect/reactivity';
import { Component } from 'effect/ui';

export const SpacesPanel = Native.component({ ...spacesDefinition, reads: nativeThemeReads })
  .make({
    ...spacesLogic,
    view: (h, model) => {
      const pending =
        h.isRunning(CreateSpace) ||
        (AsyncResult.isSuccess(h.queries.pending) && h.queries.pending.value);
      return h.view
        .prop('accessibilityLabel', 'Spaces')
        .style({ gap: 12 })
        .children(
          ListHeader(h).children(
            Heading(h, 2).children('Spaces'),
            !model.naming &&
              Button(h, {
                label: pending ? 'Creating…' : 'New space',
                variant: 'secondary',
                size: 'sm',
                disabled: pending,
                onPress: SpacesMessage.ClickedNewSpace(),
              }),
          ),
          List(h).children(
            ListItem(h).children(
              Text(h).style({ flex: 1 }).children('General'),
              Button(h, {
                label: 'Open',
                variant: 'ghost',
                size: 'sm',
                disabled: h.props.spaceId === generalSpaceId,
                onPress: SpacesMessage.ClickedOpen({ spaceId: generalSpaceId }),
              }),
            ),
            AsyncResult.isSuccess(h.queries.spaces) &&
              h.queries.spaces.value.map((id) =>
                SpaceRow(h, { key: id, props: { id, current: id === h.props.spaceId } }),
              ),
            model.naming &&
              ListItem(h)
                .style({ flexWrap: 'wrap', paddingVertical: 8 })
                .children(
                  TextField(h, {
                    label: 'Space name',
                    value: model.name,
                    maxLength: maxSpaceNameLength,
                    onUpdate: (name) => SpacesMessage.UpdatedName({ name }),
                  })
                    .prop('autoFocus', true)
                    .on('submit', SpacesMessage.SubmittedSpace()),
                  Button(h, {
                    label: 'Cancel',
                    variant: 'ghost',
                    size: 'sm',
                    onPress: SpacesMessage.CancelledNaming(),
                  }),
                  Button(h, {
                    label: 'Create',
                    variant: 'secondary',
                    size: 'sm',
                    onPress: SpacesMessage.SubmittedSpace(),
                  }),
                ),
          ),
        );
    },
  })
  .pipe(Component.provide(spacesLayers));
