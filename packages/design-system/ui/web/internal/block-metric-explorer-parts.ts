import {
  METRIC_BLUE,
  METRIC_GOOD_INK,
  METRIC_WARN_INK,
  fmtMonthDay,
  fmtSignedPct,
} from '@repo/design-system/ui/block-metric-explorer-data';
import type { ExplorerMetric } from '@repo/design-system/ui/block-metric-explorer-data';
import { BlockMetricExplorerMessage as Message } from '@repo/design-system/ui/block-metric-explorer-state';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockMetricExplorerWeb as web } from '@repo/design-system/ui/web/internal/block-metric-explorer.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

type H = Html.H<typeof Message.Type>;

export function renderMetricExplorerAside(
  h: H,
  args: {
    readonly metric: ExplorerMetric;
    readonly pin: number | null;
    readonly pinValue: number | null;
    readonly pinDate: Date | undefined;
    readonly shown: number;
    readonly shownValue: number;
    readonly shownDate: Date | undefined;
    readonly last: number;
    readonly diff: number | null;
    readonly good: boolean;
    readonly pct: number;
    readonly hasHover: boolean;
  },
) {
  const {
    metric,
    pin,
    pinValue,
    pinDate,
    shown,
    shownValue,
    shownDate,
    last,
    diff,
    good,
    pct,
    hasHover,
  } = args;

  let diffColor = good ? METRIC_GOOD_INK : METRIC_WARN_INK;
  if (shown === pin) {
    diffColor = 'var(--fg-muted)';
  }

  return h.aside
    .class(css(web.aside))
    .attr('aria-label', 'Selected weeks')
    .children(
      h.div
        .key('pinned')
        .class(css(web.statBlock))
        .children(
          h.p
            .class(css(web.statLabel))
            .children(
              h.span.key('diamond').attr('aria-hidden', 'true').class(css(web.diamond)),
              'Pinned',
            ),
          pinValue === null
            ? h.p.key('none').class(css(web.statMuted)).children('None')
            : h.p
                .key('value')
                .class(css(web.statValue))
                .children(
                  RollingNumber(h, {
                    key: 'metric-explorer-pinned',
                    text: metric.format(pinValue),
                  }),
                ),
          pinValue === null || pinDate === undefined
            ? h.p
                .key('hint')
                .class(css(blockChromeWeb.srOnly))
                .children('Click a week on the chart, or press Enter on it, to pin it.')
            : h.p
                .key('when')
                .class(css(web.statSub))
                .children(`Week of ${fmtMonthDay(pinDate)}`),
          pinValue === null
            ? ''
            : h.button
                .key('clear')
                .attr('type', 'button')
                .class(css(web.clearBtn, blockChromeWeb.interactive, blockChromeWeb.hoverInk))
                .on('click', Message.Unpinned())
                .children('Clear pin'),
        ),
      h.div
        .key('this-week')
        .class(css(web.statBlock))
        .children(
          h.p
            .class(css(web.statLabel))
            .children(
              h.span
                .key('dot')
                .attr('aria-hidden', 'true')
                .class(css(web.dot))
                .style({ background: METRIC_BLUE }),
              hasHover && shown !== last ? 'Hovered week' : 'This week',
              shown === last
                ? h.span.key('latest').class(css(blockChromeWeb.srOnly)).children(', the latest')
                : '',
            ),
          h.p.class(css(web.statValue)).children(
            RollingNumber(h, {
              key: 'metric-explorer-shown',
              text: metric.format(shownValue),
            }),
          ),
          h.p
            .class(css(web.statSub))
            .children(shownDate ? `Week of ${fmtMonthDay(shownDate)}` : ''),
        ),
      h.div
        .key('difference')
        .class(css(web.statLast))
        .children(
          h.p.class(css(web.statLabel)).children('Difference'),
          diff === null
            ? h.p.key('none').class(css(web.statMuted)).children('None')
            : h.p
                .key('value')
                .class(css(web.statValue))
                .style({
                  color: diffColor,
                })
                .children(
                  RollingNumber(h, {
                    key: 'metric-explorer-diff',
                    text: metric.diff(diff),
                  }),
                  metric.showPct && pinValue !== null
                    ? h.span.key('pct').class(css(web.pctInline)).children(fmtSignedPct(pct))
                    : '',
                ),
          diff === null
            ? h.p
                .key('hint')
                .class(css(blockChromeWeb.srOnly))
                .children('Pin a week to see how far the figure moved from it.')
            : h.p
                .key('note')
                .class(css(web.statSub))
                .children(shown === pin ? 'The pinned week itself' : 'from the pinned week'),
        ),
    );
}
