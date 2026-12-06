import {
  CreateSpace,
  spacesDefinition,
  spacesLayers,
  spacesLogic,
  SpacesMessage,
} from '@features/notes/model/spaces';
import { SpaceRow } from '@features/notes/web/space-row';
import { generalSpaceId, maxSpaceNameLength } from '@repo/access/contract/access';
import { Button } from '@repo/design-system/ui/web/button';
import { List, ListHeader, ListItem } from '@repo/design-system/ui/web/list';
import { Text } from '@repo/design-system/ui/web/text';
import { TextField } from '@repo/design-system/ui/web/text-field';
import { AsyncResult } from 'effect/reactivity';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';

export const SpacesPanel = Html.component(spacesDefinition)
  .make({
    ...spacesLogic,
    view: (h, model) => {
      const pending =
        h.isRunning(CreateSpace) ||
        (AsyncResult.isSuccess(h.queries.pending) && h.queries.pending.value);
      return h.section
        .attr('aria-label', 'Spaces')
        .class('flex flex-col gap-3')
        .children(
          ListHeader(h).children(
            h.h2.class('text-title font-semibold').children('Spaces'),
            !model.naming &&
              Button(h, {
                label: pending ? 'Creating…' : 'New space',
                small: true,
                disabled: pending,
                onPress: SpacesMessage.ClickedNewSpace(),
              }),
          ),
          List(h)
            .attr('aria-label', 'Spaces')
            .children(
              ListItem(h)
                .class('flex-wrap gap-y-2 py-2')
                .children(
                  Text(h).class('min-w-0 grow basis-32').children('General'),
                  Button(h, {
                    label: 'Open',
                    small: true,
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
                  .class('flex-wrap gap-y-2 py-2')
                  .children(
                    TextField(h, {
                      label: 'Space name',
                      value: model.name,
                      maxLength: maxSpaceNameLength,
                      onUpdate: (name) => SpacesMessage.UpdatedName({ name }),
                    })
                      .attr('autofocus', '')
                      .on('keydown', ({ key }) => {
                        if (key === 'Escape') {
                          return SpacesMessage.CancelledNaming();
                        }
                        return key === 'Enter' ? SpacesMessage.SubmittedSpace() : undefined;
                      }),
                    h.div.class('flex gap-2').children(
                      Button(h, {
                        label: 'Cancel',
                        small: true,
                        onPress: SpacesMessage.CancelledNaming(),
                      }),
                      Button(h, {
                        label: 'Create',
                        small: true,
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
