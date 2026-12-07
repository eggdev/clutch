import * as Native from '@effect/ui-native/Native';
import {
  ChangeMembership,
  spaceRowDefinition,
  spaceRowLayers,
  spaceRowLogic,
  SpaceRowMessage,
} from '@features/notes/model/space-row';
import { Button } from '@repo/design-system/ui/native/button';
import { ListItem } from '@repo/design-system/ui/native/list';
import { Text } from '@repo/design-system/ui/native/text';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { AsyncResult } from 'effect/reactivity';
import { Component } from 'effect/ui';

export const SpaceRow = Native.component({ ...spaceRowDefinition, reads: nativeThemeReads })
  .make({
    ...spaceRowLogic,
    view: (h) => {
      const result = h.queries.space;
      const member =
        AsyncResult.isSuccess(h.queries.membership) && h.queries.membership.value.length > 0;
      const pending =
        h.isRunning(ChangeMembership) ||
        (AsyncResult.isSuccess(h.queries.pending) && h.queries.pending.value);
      return ListItem(h)
        .style({ flexWrap: 'wrap', paddingVertical: 8 })
        .children(
          AsyncResult.isSuccess(result) &&
            result.value &&
            Text(h).style({ flexGrow: 1, flexBasis: 128 }).children(result.value.name),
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
                }),
              ]
            : Button(h, {
                label: pending ? 'Joining…' : 'Join',
                variant: 'secondary',
                size: 'sm',
                disabled: pending,
                onPress: SpaceRowMessage.ClickedJoin(),
              }),
        );
    },
  })
  .pipe(Component.provide(spaceRowLayers));
