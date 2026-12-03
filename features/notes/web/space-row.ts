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
        .class('flex-wrap gap-y-2 py-2')
        .children(
          Text(h).class('min-w-0 grow basis-32').children(result.value.name),
          h.div.class('flex gap-2').children(
            member
              ? [
                  Button(h, {
                    label: 'Open',
                    small: true,
                    disabled: h.props.current,
                    onPress: SpaceRowMessage.ClickedOpen(),
                  }),
                  Button(h, {
                    label: pending ? 'Leaving…' : 'Leave',
                    small: true,
                    disabled: pending,
                    onPress: SpaceRowMessage.ClickedLeave(),
                  }).attr('aria-busy', pending ? 'true' : 'false'),
                ]
              : Button(h, {
                  label: pending ? 'Joining…' : 'Join',
                  small: true,
                  disabled: pending,
                  onPress: SpaceRowMessage.ClickedJoin(),
                }).attr('aria-busy', pending ? 'true' : 'false'),
          ),
        );
    },
  })
  .pipe(Component.provide(spaceRowLayers));
