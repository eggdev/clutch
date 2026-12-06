import {
  BAR_OVER,
  INK_OVER,
  INK_UNDER,
  TICK_AT,
  barShares,
  money,
  signed,
} from '@repo/design-system/ui/block-budget-variance-data';
import type { Figures } from '@repo/design-system/ui/block-budget-variance-data';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockBudgetVariance } from '@repo/design-system/ui/native/styles/block-budget-variance';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/**
 * The bar: fill up to the actual, a tick at the budget, and the part past it
 * in the over color. The track runs to 125% of the budget.
 */
export const Bar = <M>(
  h: ThemedH<M>,
  o: {
    readonly ratio: number;
    readonly color: string | null;
    readonly size: 'thick' | 'thin' | 'total';
  },
) => {
  const s = blockBudgetVariance(h.reads.theme);
  const { fill, over } = barShares(o.ratio);
  const fillStyle = { thick: s.fillThick, thin: s.fillThin, total: s.fillTotal }[o.size];
  const overStyle = { thick: s.overThick, thin: s.overThin, total: s.overTotal }[o.size];
  return h.view
    .prop('accessible', false)
    .style(s.track.view)
    .children(
      h.view.key('fill').style({
        ...fillStyle.view,
        ...(over === 0 && s.closed.view),
        width: `${fill}%`,
        ...(o.color === null ? {} : { backgroundColor: nativeColor(o.color) }),
      }),
      h.view.key('over').style({
        ...overStyle.view,
        left: `${TICK_AT}%`,
        width: `${over}%`,
        backgroundColor: nativeColor(BAR_OVER),
      }),
      h.view.key('tick').style({ ...s.tick.view, left: `${TICK_AT}%` }),
    );
};

/** `$593.6K of $612.0K`: spend against budget. */
export const SubLine = <M>(h: ThemedH<M>, f: Figures) => {
  const s = blockBudgetVariance(h.reads.theme);
  return h.text
    .style({ ...s.subLine.text, fontVariant: ['tabular-nums'] })
    .children(`${money(f.actual)} of ${money(f.budget)}`);
};

/** The variance in dollars and as a share of the budget, in the ink of under or over. */
export const FigureBlock = <M>(h: ThemedH<M>, f: Figures) => {
  const s = blockBudgetVariance(h.reads.theme);
  return h.view.style(s.figures.view).children(
    h.text
      .style({
        ...s.variance.text,
        color: nativeColor(f.over ? INK_OVER : INK_UNDER),
        fontVariant: ['tabular-nums'],
      })
      .children(signed(f)),
    h.text
      .style({ ...s.share.text, fontVariant: ['tabular-nums'] })
      .children(`${f.pct.toFixed(1)}% ${f.over ? 'over' : 'under'}`),
  );
};
