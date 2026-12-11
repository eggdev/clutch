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
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { heading } from '@repo/design-system/ui/native/heading';
import { list, listHeader, listItem } from '@repo/design-system/ui/native/list';
import { sidebarGroup, sidebarItem } from '@repo/design-system/ui/native/sidebar';
import { textField } from '@repo/design-system/ui/native/text-field';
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
        .style({ gap: nativeMetrics.spacing * 3 })
        .children(
          listHeader(h).children(
            heading(h, 2).children('Spaces'),
            !model.naming &&
              button(h, {
                label: pending ? 'Creating…' : 'New space',
                variant: 'secondary',
                size: 'sm',
                disabled: pending,
                onPress: SpacesMessage.ClickedNewSpace(),
              }),
          ),
          sidebarGroup(h).children(
            h.view.style({ flexDirection: 'row', minHeight: nativeMetrics.controlHeight }).children(
              sidebarItem(h, {
                label: 'General',
                active: h.props.spaceId === generalSpaceId,
                onPress: SpacesMessage.ClickedOpen({ spaceId: generalSpaceId }),
              }).style({ flex: 1 }),
            ),
            AsyncResult.isSuccess(h.queries.spaces) &&
              h.queries.spaces.value.map((id) =>
                SpaceRow(h, { key: id, props: { id, current: id === h.props.spaceId } }),
              ),
          ),
          model.naming &&
            list(h).children(
              listItem(h).children(
                h.view
                  .style({
                    flex: 1,
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: nativeMetrics.spacing * 2,
                    paddingVertical: nativeMetrics.spacing * 2,
                  })
                  .children(
                    textField(h, {
                      label: 'Space name',
                      value: model.name,
                      maxLength: maxSpaceNameLength,
                      onUpdate: (name) => SpacesMessage.UpdatedName({ name }),
                    })
                      .prop('autoFocus', true)
                      .on('submit', SpacesMessage.SubmittedSpace()),
                    button(h, {
                      label: 'Cancel',
                      variant: 'ghost',
                      size: 'sm',
                      onPress: SpacesMessage.CancelledNaming(),
                    }),
                    button(h, {
                      label: 'Create',
                      variant: 'secondary',
                      size: 'sm',
                      disabled: pending,
                      onPress: SpacesMessage.SubmittedSpace(),
                    }),
                  ),
              ),
            ),
        );
    },
  })
  .pipe(Component.provide(spacesLayers));
