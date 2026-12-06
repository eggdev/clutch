import { PRIORITIES, PRIORITY_COLORS } from '@repo/design-system/ui/block-priority-badges-data';
import type {
  BlockPriorityBadgeOptions,
  BlockPriorityBadgesOptions,
} from '@repo/design-system/ui/block-priority-badges-options';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** One priority tag. */
export function BlockPriorityBadge<M>(h: ThemedH<M>, options: BlockPriorityBadgeOptions) {
  const { theme } = h.reads;
  const entry = PRIORITIES.find((p) => p.id === options.priority) ?? PRIORITIES[0];
  if (entry === undefined) {
    return h.view;
  }
  const palette =
    entry.id === 'low'
      ? { border: theme.line, bg: theme.surfaceRaised, text: theme.fgMuted }
      : PRIORITY_COLORS[entry.id];

  const badge = h.view
    .prop('accessible', true)
    .prop('accessibilityLabel', entry.label)
    .style({
      height: 22,
      borderRadius: 6,
      borderWidth: 1,
      borderStyle: 'solid',
      borderColor: palette.border,
      backgroundColor: palette.bg,
      paddingHorizontal: 10,
      alignItems: 'center',
      justifyContent: 'center',
    })
    .children(
      h.text
        .style({
          fontFamily: nativeMetrics.fontFamily,
          fontSize: 11,
          lineHeight: 16,
          fontWeight: '400',
          color: palette.text,
        })
        .children(entry.label),
    );
  return options.key === undefined ? badge : badge.key(options.key);
}

/** The four priority tags (urgent, high, medium, low) in a wrapping row. */
export function BlockPriorityBadges<M>(h: ThemedH<M>, options: BlockPriorityBadgesOptions = {}) {
  const row = h.view
    .prop('accessible', true)
    .prop('accessibilityLabel', 'Priorities')
    .style({
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    })
    .children(...PRIORITIES.map((p) => BlockPriorityBadge(h, { priority: p.id, key: p.id })));
  return options.key === undefined ? row : row.key(options.key);
}
