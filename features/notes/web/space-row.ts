import { Component } from '@effect/ui';
import { Html } from '@effect/ui/html';
import {
  ChangeMembership,
  spaceRowDefinition,
  spaceRowLayers,
  spaceRowLogic,
  SpaceRowMessage,
} from '@features/notes/model/space-row';
import { Button, ListItem, Text } from '@repo/design-system/ui/web';
import { AsyncResult } from 'effect/reactivity';

export const SpaceRow = Html.component(spaceRowDefinition)
  .make({
    ...spaceRowLogic,
    view: (h) => {
      const result = h.queries.space;
      if (!AsyncResult.isSuccess(result) || !result.value) {
        return h.text('');
      }
      const member =
        AsyncResult.isSuccess(h.queries.membership) && h.queries.membership.value.length > 0;
      const pending =
        h.isRunning(ChangeMembership) ||
        (AsyncResult.isSuccess(h.queries.pending) && h.queries.pending.value);
      return ListItem(h)
        .class('flex-wrap gap-y-2 py-2')
        .children(
          Text(h).class('min-w-0 grow basis-32').children(result.value.name),
          h.div.class('flex gap-2').children(
            member
              ? [
                  Button(h, {
                    small: true,
                    disabled: h.props.current,
                    onPress: SpaceRowMessage.ClickedOpen(),
                  }).children('Open'),
                  Button(h, {
                    small: true,
                    disabled: pending,
                    onPress: SpaceRowMessage.ClickedLeave(),
                  })
                    .attr('aria-busy', String(pending))
                    .children(pending ? 'Leaving…' : 'Leave'),
                ]
              : Button(h, {
                  small: true,
                  disabled: pending,
                  onPress: SpaceRowMessage.ClickedJoin(),
                })
                  .attr('aria-busy', String(pending))
                  .children(pending ? 'Joining…' : 'Join'),
          ),
        );
    },
  })
  .pipe(Component.provide(spaceRowLayers));
