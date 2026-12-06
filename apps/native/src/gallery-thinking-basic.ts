import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ThinkingIndicator } from '@repo/design-system/ui/native/thinking-indicator';
import { ThinkingReasoning } from '@repo/design-system/ui/native/thinking-reasoning';
import { ThinkingState } from '@repo/design-system/ui/native/thinking-state';

export function galleryThinkingBasic<M>(h: ThemedH<M>) {
  const wrap = () =>
    h.view.style({
      width: 360,
      maxWidth: '100%',
      gap: 16,
      padding: 24,
      backgroundColor: h.reads.theme.surface,
    });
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
