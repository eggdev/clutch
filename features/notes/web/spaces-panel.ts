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
import { Card } from '@repo/design-system/ui/web/card';
import { List, ListItem } from '@repo/design-system/ui/web/list';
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
      const isGeneral = h.props.spaceId === generalSpaceId;
      return h.section
        .attr('aria-label', 'Spaces')
        .class('flex flex-col gap-3')
        .children(
          h.div.class('flex items-center justify-between gap-2 px-1').children(
            h.h2
              .class('text-caption font-medium tracking-sidebar-label text-group-label uppercase')
              .children('Spaces'),
            !model.naming &&
              Button(h, {
                label: pending ? 'Creating…' : 'New space',
                variant: 'secondary',
                size: 'sm',
                disabled: pending,
                onPress: SpacesMessage.ClickedNewSpace(),
              }),
          ),
          List(h)
            .attr('aria-label', 'Spaces')
            .children(
              ListItem(h)
                .class(
                  isGeneral
                    ? 'flex-wrap gap-y-2 bg-press py-2'
                    : 'flex-wrap gap-y-2 py-2 hover:bg-hover',
                )
                .children(
                  Text(h)
                    .class(
                      isGeneral
                        ? 'min-w-0 grow basis-28 font-medium text-accent-text'
                        : 'min-w-0 grow basis-28 text-fg',
                    )
                    .children('General'),
                  Button(h, {
                    label: 'Open',
                    variant: 'ghost',
                    size: 'sm',
                    disabled: isGeneral,
                    onPress: SpacesMessage.ClickedOpen({ spaceId: generalSpaceId }),
                  }),
                ),
              AsyncResult.isSuccess(h.queries.spaces) &&
                h.queries.spaces.value.map((id) =>
                  SpaceRow(h, { key: id, props: { id, current: id === h.props.spaceId } }),
                ),
            ),
          model.naming &&
            Card(h, { size: 'sm' })
              .class('flex flex-col gap-3')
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
                h.div.class('flex justify-end gap-2').children(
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
                    disabled: pending,
                    onPress: SpacesMessage.SubmittedSpace(),
                  }),
                ),
              ),
        );
    },
  })
  .pipe(Component.provide(spacesLayers));
