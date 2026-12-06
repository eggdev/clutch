import { ThinkingIndicator } from '@repo/design-system/ui/web/thinking-indicator';
import { ThinkingReasoning } from '@repo/design-system/ui/web/thinking-reasoning';
import { ThinkingState } from '@repo/design-system/ui/web/thinking-state';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const styles = stylex.create({
  box: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 16,
    width: 360,
    padding: 24,
    backgroundColor: 'var(--surface)',
  },
});

export function galleryThinkingBasic<M>(h: Html.H<M>) {
  const wrap = () => h.div.class(stylex.props(styles.box).className);
  return {
    'thinking-indicator': () =>
      wrap().children(
        ThinkingIndicator(h, { key: 'default' }),
        ThinkingIndicator(h, {
          key: 'custom',
          words: ['Searching', 'Reading the docs', 'Writing'],
          intervalMs: 2500,
        }),
      ),
    'thinking-state': () => wrap().children(ThinkingState(h)),
    'thinking-reasoning': () => wrap().children(ThinkingReasoning(h, { key: 'reasoning' })),
  };
}
