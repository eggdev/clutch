import { ContextCard, ContextCards } from '@repo/design-system/ui/native/context-cards';
import { InsightCards } from '@repo/design-system/ui/native/insight-cards';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryContextInsight<M>(h: ThemedH<M>) {
  return {
    'context-cards': () =>
      h.view.style({ gap: 24 }).children(
        ContextCards(h, { key: 'chunks' }),
        ContextCard(h, {
          title: 'Pricing note',
          chars: 1250,
          source: { kind: 'PDF', name: 'Pricing Policy.pdf' },
          body: 'Wholesale pricing is reviewed each quarter.',
        }),
      ),
    'insight-cards': () => InsightCards(h, { key: 'insights' }),
  };
}
