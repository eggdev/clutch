import {
  ChangeMembership,
  spaceRowDefinition,
  spaceRowLayers,
  spaceRowLogic,
  SpaceRowMessage,
} from '@features/notes/model/space-row';
import { Button } from '@repo/design-system/ui/web/button';
import { ListItem } from '@repo/design-system/ui/web/list';
import { Text } from '@repo/design-system/ui/web/text';
import { AsyncResult } from 'effect/reactivity';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';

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
        .class(
          h.props.current
            ? 'flex-wrap gap-y-2 bg-press py-2'
            : 'flex-wrap gap-y-2 py-2 hover:bg-hover',
        )
        .children(
          Text(h)
            .class(
              h.props.current
                ? 'min-w-0 grow basis-28 font-medium text-accent-text'
                : 'min-w-0 grow basis-28 text-fg',
            )
            .children(result.value.name),
          h.div.class('flex gap-1').children(
            member
              ? [
                  Button(h, {
                    label: 'Open',
                    variant: 'ghost',
                    size: 'sm',
                    disabled: h.props.current,
                    onPress: SpaceRowMessage.ClickedOpen(),
                  }),
                  Button(h, {
                    label: pending ? 'Leaving…' : 'Leave',
                    variant: 'ghost',
                    size: 'sm',
                    disabled: pending,
                    onPress: SpaceRowMessage.ClickedLeave(),
                  }).attr('aria-busy', pending ? 'true' : 'false'),
                ]
              : Button(h, {
                  label: pending ? 'Joining…' : 'Join',
                  variant: 'secondary',
                  size: 'sm',
                  disabled: pending,
                  onPress: SpaceRowMessage.ClickedJoin(),
                }).attr('aria-busy', pending ? 'true' : 'false'),
          ),
        );
    },
  })
  .pipe(Component.provide(spaceRowLayers));
