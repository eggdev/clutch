import { space } from '@repo/design-system/ui/tokens.stylex';
import { ContextCard, ContextCards } from '@repo/design-system/ui/web/context-cards';
import { InsightCards } from '@repo/design-system/ui/web/insight-cards';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const layout = stylex.create({
  context: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[6],
    width: 'calc(var(--spacing) * 95)',
  },
});

export function galleryContextInsight<M>(h: Html.H<M>) {
  return {
    'context-cards': () =>
      h.div.class(stylex.props(layout.context).className).children(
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
