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
import { blockBudgetVariance as s } from '@repo/design-system/ui/styles/block-budget-variance';
import { css } from '@repo/design-system/ui/web/internal/agent-kit';
import { blockBudgetVarianceWeb as web } from '@repo/design-system/ui/web/internal/block-budget-variance.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import type { Html } from 'effect/ui/html';

/**
 * The bar: fill up to the actual, a tick at the budget, and the part past it
 * in the over color. The track runs to 125% of the budget.
 */
export const Bar = <M>(
  h: Html.H<M>,
  o: {
    readonly ratio: number;
    readonly color: string | null;
    readonly size: 'thick' | 'thin' | 'total';
  },
) => {
  const { fill, over } = barShares(o.ratio);
  const fillStyle = { thick: s.fillThick, thin: s.fillThin, total: s.fillTotal }[o.size];
  const overStyle = { thick: s.overThick, thin: s.overThin, total: s.overTotal }[o.size];
  return h.div
    .attr('aria-hidden', 'true')
    .class(css(s.track))
    .children(
      h.div
        .key('fill')
        .class(css(fillStyle, over === 0 && s.closed, web.slide))
        .style(
          o.color === null ? { width: `${fill}%` } : { width: `${fill}%`, background: o.color },
        ),
      h.div
        .key('over')
        .class(css(overStyle, web.slide))
        .style({ left: `${TICK_AT}%`, width: `${over}%`, background: BAR_OVER }),
      h.div
        .key('tick')
        .class(css(s.tick))
        .style({ left: `${TICK_AT}%` }),
    );
};

/** `$593.6K of $612.0K`, which the row's own label already says, so a screen reader skips it. */
export const SubLine = <M>(h: Html.H<M>, id: string, f: Figures) =>
  h.span
    .attr('aria-hidden', 'true')
    .class(css(s.subLine))
    .children(
      RollingNumber(h, { key: `${id}-actual`, text: money(f.actual) }),
      'of',
      RollingNumber(h, { key: `${id}-budget`, text: money(f.budget) }),
    );

/** The variance in dollars and as a share of the budget, in the ink of under or over. */
export const FigureBlock = <M>(h: Html.H<M>, id: string, f: Figures) =>
  h.div
    .key(`${id}-fig`)
    .attr('aria-hidden', 'true')
    .class(css(s.figures))
    .children(
      h.span
        .class(css(s.variance))
        .style({ color: f.over ? INK_OVER : INK_UNDER })
        .children(RollingNumber(h, { key: `${id}-var`, text: signed(f) })),
      h.span
        .class(css(s.share))
        .children(
          RollingNumber(h, { key: `${id}-pct`, text: `${f.pct.toFixed(1)}%` }),
          f.over ? 'over' : 'under',
        ),
    );
