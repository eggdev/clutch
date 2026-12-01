import { Component } from '@effect/ui';
import * as Native from '@effect/ui-native/Native';
import {
  ChangeMembership,
  spaceRowDefinition,
  spaceRowLayers,
  spaceRowLogic,
  SpaceRowMessage,
} from '@features/notes/model/space-row';
import { Button, ListItem, nativeThemeReads, Text } from '@repo/design-system/ui/native';
import { AsyncResult } from 'effect/reactivity';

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
                  disabled: h.props.current,
                  onPress: SpaceRowMessage.ClickedOpen(),
                }),
                Button(h, {
                  label: pending ? 'Leaving…' : 'Leave',
                  disabled: pending,
                  onPress: SpaceRowMessage.ClickedLeave(),
                }),
              ]
            : Button(h, {
                label: pending ? 'Joining…' : 'Join',
                disabled: pending,
                onPress: SpaceRowMessage.ClickedJoin(),
              }),
        );
    },
  })
  .pipe(Component.provide(spaceRowLayers));
