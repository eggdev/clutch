import * as Gate from '@features/notes/gate';
import * as ModelSpaceRow from '@features/notes/model/space-row';
import { button } from '@repo/design-system/ui/web/button';
import * as WebSidebar from '@repo/design-system/ui/web/sidebar';
import { AsyncResult } from 'effect/reactivity';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';

/**
 * One space in the spaces panel: the row opens the space, and its button joins
 * or leaves it. On a touch screen the row is at least 44px tall, and the item
 * stretches to fill it.
 */
export const SpaceRow = Html.component(ModelSpaceRow.spaceRowDefinition)
  .make({
    ...ModelSpaceRow.spaceRowLogic,
    view: (h) => {
      const result = h.queries.space;
      if (!AsyncResult.isSuccess(result) || !result.value) {
        return h.text('');
      }
      const { name } = result.value;
      const member =
        AsyncResult.isSuccess(h.queries.membership) && h.queries.membership.value.length > 0;
      const pending =
        h.isRunning(ModelSpaceRow.ChangeMembership) ||
        (AsyncResult.isSuccess(h.queries.pending) && h.queries.pending.value);
      const leaveLabel = pending ? 'Leaving…' : 'Leave';
      const joinLabel = pending ? 'Joining…' : 'Join';
      return h.div
        .attr('role', 'listitem')
        .class('flex gap-1 pointer-coarse:min-h-11')
        .children(
          WebSidebar.sidebarItem(h, {
            label: name,
            active: h.props.current,
            className: 'min-w-0 flex-1',
            href: Gate.notesHref(h.props.id),
            onPress: ModelSpaceRow.SpaceRowMessage.ClickedOpen(),
          }),
          member
            ? button(h, {
                label: leaveLabel,
                variant: 'ghost',
                size: 'sm',
                loading: pending,
                accessibleName: `${leaveLabel} ${name}`,
                className: 'self-center',
                onPress: ModelSpaceRow.SpaceRowMessage.ClickedLeave(),
              })
            : button(h, {
                label: joinLabel,
                variant: 'secondary',
                size: 'sm',
                loading: pending,
                accessibleName: `${joinLabel} ${name}`,
                className: 'self-center',
                onPress: ModelSpaceRow.SpaceRowMessage.ClickedJoin(),
              }),
        );
    },
  })
  .pipe(Component.provide(ModelSpaceRow.spaceRowLayers));
