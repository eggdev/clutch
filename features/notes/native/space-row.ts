import * as Native from '@effect/ui-native/Native';
import {
  ChangeMembership,
  spaceRowDefinition,
  spaceRowLayers,
  spaceRowLogic,
  SpaceRowMessage,
} from '@features/notes/model/space-row';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { sidebarItem } from '@repo/design-system/ui/native/sidebar';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { AsyncResult } from 'effect/reactivity';
import { Component } from 'effect/ui';

/**
 * One space in the spaces panel: the row opens the space, and its button joins
 * or leaves it. The row is a 44pt touch target, and the item stretches to fill it.
 */
export const SpaceRow = Native.component({ ...spaceRowDefinition, reads: nativeThemeReads })
  .make({
    ...spaceRowLogic,
    view: (h) => {
      const result = h.queries.space;
      if (!AsyncResult.isSuccess(result) || !result.value) {
        return h.view;
      }
      const { name } = result.value;
      const member =
        AsyncResult.isSuccess(h.queries.membership) && h.queries.membership.value.length > 0;
      const pending =
        h.isRunning(ChangeMembership) ||
        (AsyncResult.isSuccess(h.queries.pending) && h.queries.pending.value);
      const leaveLabel = pending ? 'Leaving…' : 'Leave';
      const joinLabel = pending ? 'Joining…' : 'Join';
      return h.view
        .style({
          flexDirection: 'row',
          minHeight: nativeMetrics.controlHeight,
          gap: nativeMetrics.spacing,
        })
        .children(
          sidebarItem(h, {
            label: name,
            active: h.props.current,
            onPress: SpaceRowMessage.ClickedOpen(),
          }).style({ flex: 1, minWidth: 0 }),
          member
            ? button(h, {
                label: leaveLabel,
                variant: 'ghost',
                size: 'sm',
                loading: pending,
                accessibleName: `${leaveLabel} ${name}`,
                onPress: SpaceRowMessage.ClickedLeave(),
              }).style({ alignSelf: 'center' })
            : button(h, {
                label: joinLabel,
                variant: 'secondary',
                size: 'sm',
                loading: pending,
                accessibleName: `${joinLabel} ${name}`,
                onPress: SpaceRowMessage.ClickedJoin(),
              }).style({ alignSelf: 'center' }),
        );
    },
  })
  .pipe(Component.provide(spaceRowLayers));
