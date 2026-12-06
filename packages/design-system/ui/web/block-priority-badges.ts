import { PRIORITIES } from '@repo/design-system/ui/block-priority-badges-data';
import type {
  BlockPriorityBadgeOptions,
  BlockPriorityBadgesOptions,
} from '@repo/design-system/ui/block-priority-badges-options';
import { blockPriorityBadgesWeb as web } from '@repo/design-system/ui/web/internal/block-priority-badges.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** One priority tag. */
export function BlockPriorityBadge<M>(h: Html.H<M>, options: BlockPriorityBadgeOptions) {
  const entry = PRIORITIES.find((p) => p.id === options.priority) ?? PRIORITIES[0];
  if (entry === undefined) {
    return h.span;
  }
  const base = h.span
    .class(stylex.props(web.badge, web[entry.id]).className, options.className)
    .attr('data-priority', entry.id)
    .children(entry.label);
  return options.key === undefined ? base : base.key(options.key);
}

/** The four priority tags (urgent, high, medium, low) in a wrapping row. */
export function BlockPriorityBadges<M>(h: Html.H<M>, options: BlockPriorityBadgesOptions = {}) {
  const list = h.ul
    .class(stylex.props(web.list).className, options.className)
    .attr('aria-label', 'Priorities')
    .children(
      ...PRIORITIES.map((p) => h.li.key(p.id).children(BlockPriorityBadge(h, { priority: p.id }))),
    );
  return options.key === undefined ? list : list.key(options.key);
}
