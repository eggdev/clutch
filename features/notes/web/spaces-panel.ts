import { notesHref } from '@features/notes/gate';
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
import { SidebarGroup, SidebarGroupLabel, SidebarItem } from '@repo/design-system/ui/web/sidebar';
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
      return h.nav
        .attr('aria-label', 'Spaces')
        .class('flex flex-col gap-3')
        .children(
          h.div.class('flex items-center justify-between gap-2').children(
            SidebarGroupLabel(h).children('Spaces'),
            !model.naming &&
              Button(h, {
                label: pending ? 'Creating…' : 'New space',
                variant: 'secondary',
                size: 'sm',
                disabled: pending,
                onPress: SpacesMessage.ClickedNewSpace(),
              }),
          ),
          SidebarGroup(h)
            .attr('role', 'list')
            .children(
              h.div
                .attr('role', 'listitem')
                .class('flex pointer-coarse:min-h-11')
                .children(
                  SidebarItem(h, {
                    label: 'General',
                    active: h.props.spaceId === generalSpaceId,
                    className: 'flex-1',
                    href: notesHref(generalSpaceId),
                    onPress: SpacesMessage.ClickedOpen({
                      spaceId: generalSpaceId,
                    }),
                  }),
                ),
              AsyncResult.isSuccess(h.queries.spaces) &&
                h.queries.spaces.value.map((id) =>
                  SpaceRow(h, {
                    key: id,
                    props: { id, current: id === h.props.spaceId },
                  }),
                ),
            ),
          model.naming &&
            Card(h, { size: 'sm' }).children(
              h.div.class('flex flex-col gap-3').children(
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
            ),
        );
    },
  })
  .pipe(Component.provide(spacesLayers));
