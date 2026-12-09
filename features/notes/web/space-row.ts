import {
  ChangeMembership,
  spaceRowDefinition,
  spaceRowLayers,
  spaceRowLogic,
  SpaceRowMessage,
} from '@features/notes/model/space-row';
import { Button } from '@repo/design-system/ui/web/button';
import { SidebarItem } from '@repo/design-system/ui/web/sidebar';
import { AsyncResult } from 'effect/reactivity';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';

/** One space in the spaces panel: the row opens the space, and its button joins or leaves it. */
export const SpaceRow = Html.component(spaceRowDefinition)
  .make({
    ...spaceRowLogic,
    view: (h) => {
      const result = h.queries.space;
      if (!AsyncResult.isSuccess(result) || !result.value) {
        return h.text('');
      }
      const { name } = result.value;
      const member =
        AsyncResult.isSuccess(h.queries.membership) && h.queries.membership.value.length > 0;
      const pending =
        h.isRunning(ChangeMembership) ||
        (AsyncResult.isSuccess(h.queries.pending) && h.queries.pending.value);
      const leaveLabel = pending ? 'Leaving…' : 'Leave';
      const joinLabel = pending ? 'Joining…' : 'Join';
      return h.div
        .attr('role', 'listitem')
        .class('flex items-center gap-1')
        .children(
          SidebarItem(h, {
            label: name,
            active: h.props.current,
            className: 'min-w-0 flex-1',
            onPress: SpaceRowMessage.ClickedOpen(),
          }),
          member
            ? Button(h, {
                label: leaveLabel,
                variant: 'ghost',
                size: 'sm',
                loading: pending,
                accessibleName: `${leaveLabel} ${name}`,
                onPress: SpaceRowMessage.ClickedLeave(),
              })
            : Button(h, {
                label: joinLabel,
                variant: 'secondary',
                size: 'sm',
                loading: pending,
                accessibleName: `${joinLabel} ${name}`,
                onPress: SpaceRowMessage.ClickedJoin(),
              }),
        );
    },
  })
  .pipe(Component.provide(spaceRowLayers));
