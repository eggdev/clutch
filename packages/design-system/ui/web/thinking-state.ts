import { thinkingState } from '@repo/design-system/ui/styles/thinking-state';
import type { ThinkingStateOptions } from '@repo/design-system/ui/thinking-state-options';
import { motion } from '@repo/design-system/ui/web/internal/thinking-motion.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export function ThinkingState<M>(h: Html.H<M>, _options: ThinkingStateOptions = {}) {
  return h.span
    .class(stylex.props(thinkingState.label, motion.shimmer).className)
    .children('Thinking');
}
