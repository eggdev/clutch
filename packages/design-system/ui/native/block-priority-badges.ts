import { withLabels } from '@repo/design-system/ui/block-labels';
import {
  PRIORITY_ORDER,
  PRIORITY_VARIANT,
  blockPriorityBadgesLabels,
} from '@repo/design-system/ui/block-priority-badges-options';
import type {
  BlockPriorityBadgeOptions,
  BlockPriorityBadgesOptions,
} from '@repo/design-system/ui/block-priority-badges-options';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { badge as uiBadge } from '@repo/design-system/ui/native/badge';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** One priority tag, colored by its status role. */
export function blockPriorityBadge<M>(h: ThemedH<M>, options: BlockPriorityBadgeOptions) {
  const l = withLabels(blockPriorityBadgesLabels, options.labels);
  const badge = uiBadge(h, {
    variant: PRIORITY_VARIANT[options.priority],
    label: l[options.priority],
  });
  return options.key === undefined ? badge : badge.key(options.key);
}

/** The priority tags, most pressing first, in a wrapping row. */
export function blockPriorityBadges<M>(h: ThemedH<M>, options: BlockPriorityBadgesOptions = {}) {
  const l = withLabels(blockPriorityBadgesLabels, options.labels);
  const row = h.view
    .prop('accessibilityRole', 'list')
    .prop('accessibilityLabel', l.list)
    .style({
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: nativeMetrics.spacing * 2,
    })
    .children(
      (options.priorities ?? PRIORITY_ORDER).map((priority) =>
        blockPriorityBadge(h, { priority, key: priority, labels: l }),
      ),
    );
  return options.key === undefined ? row : row.key(options.key);
}
