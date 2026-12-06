import {
  SIGNALS,
  ACCOUNT,
  PERIODS,
  SPARK,
  band,
  deltaText,
  elapsedPercent,
  scoreDrop,
  sparkPath,
} from '@repo/design-system/ui/block-account-health-data';
import type { Signal } from '@repo/design-system/ui/block-account-health-data';
import type { BlockAccountHealthOptions } from '@repo/design-system/ui/block-account-health-options';
import {
  BlockAccountHealthMessage as Message,
  blockAccountHealthSpec,
  blockAccountHealthState,
  blockAccountHealthView,
} from '@repo/design-system/ui/block-account-health-state';
import { statusDot, statusLabel } from '@repo/design-system/ui/block-colors';
import type { Status } from '@repo/design-system/ui/block-colors';
import { blockAccountHealth } from '@repo/design-system/ui/styles/block-account-health';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { BlockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockAccountHealthWeb as web } from '@repo/design-system/ui/web/internal/block-account-health.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowDown, ArrowUp, Check, Plus, RotateCw, Sparkles } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockAccountHealthSpec).make({
  ...blockAccountHealthState,
  view: (h, model) => {
    const { period, summary, writing, added } = blockAccountHealthView(model);
    const status = band(ACCOUNT.score);
    const elapsed = elapsedPercent();
    const dot = (value: Status) =>
      h.span
        .attr('aria-hidden', 'true')
        .class(css(blockAccountHealth.dot))
        .style({ backgroundColor: statusDot[value] });
    const button = (...looks: ReadonlyArray<stylex.StyleXStyles | false>) =>
      css(
        blockChrome.button,
        blockChrome.h9,
        blockAccountHealth.action,
        blockChromeWeb.interactive,
        blockChromeWeb.nowrap,
        ...looks,
      );

    const signalRow = (s: Signal) => {
      const delta = s.delta[period];
      const up = delta >= 0;
      return h.div
        .key(`signal-${s.id}`)
        .attr('role', 'listitem')
        .class(css(blockAccountHealth.signal, blockAccountHealth.signalFixed))
        .children(
          h.span
            .key('label')
            .class(css(blockAccountHealth.signalLabel))
            .children(
              Icon(h, { icon: s.icon, size: 16, className: css(blockAccountHealth.icon) }),
              h.span
                .class(css(blockAccountHealth.signalName, blockChromeWeb.truncate))
                .children(s.label),
            ),
          h.span
            .key('value')
            .class(css(blockAccountHealth.signalValue, blockChromeWeb.tabular))
            .children(s.value),
          h.span
            .key('spark')
            .attr('aria-hidden', 'true')
            .class(css(blockAccountHealth.spark))
            .children(
              h.svg
                .attrs({
                  viewBox: `0 0 ${SPARK.width} ${SPARK.height}`,
                  width: String(SPARK.width),
                  height: String(SPARK.height),
                  class: css(web.sparkSvg),
                })
                .children(
                  h.path.attrs({
                    d: sparkPath(s, period),
                    fill: 'none',
                    class: css(web.sparkLine),
                    'stroke-width': '1.25',
                    'stroke-linejoin': 'round',
                    'stroke-linecap': 'round',
                  }),
                ),
            ),
          h.span
            .key('delta')
            .class(css(blockAccountHealth.delta, blockChromeWeb.tabular))
            .children(
              Icon(h, { icon: up ? ArrowUp : ArrowDown, size: 12 }),
              h.span.class(css(blockChromeWeb.srOnly)).children(up ? 'Up' : 'Down'),
              RollingNumber(h, { key: `delta-${s.id}`, text: deltaText(delta) }),
            ),
          h.span
            .key('status')
            .class(css(blockAccountHealth.statusCell))
            .children(
              dot(s.status),
              h.span.class(css(blockAccountHealth.statusText)).children(statusLabel[s.status]),
            ),
        );
    };

    return h.section
      .attr('aria-labelledby', 'account-health-title')
      .class(css(blockChrome.card), h.props.className)
      .children(
        h.header.class(css(blockAccountHealth.header)).children(
          h.div
            .key('title')
            .class(css(blockAccountHealth.titleBlock))
            .children(
              h.h2
                .attr('id', 'account-health-title')
                .class(css(blockChrome.title))
                .children(ACCOUNT.name),
              h.p.class(css(blockChrome.subtitle)).children(ACCOUNT.plan),
            ),
          h.div
            .key('controls')
            .class(css(blockAccountHealth.controls))
            .children(
              BlockRangePicker(h, {
                key: 'account-health-period',
                label: 'Trend period',
                options: PERIODS,
                value: period,
                onChange: (value) => Message.ChangedPeriod({ value }),
              }),
            ),
        ),
        h.div
          .key('score')
          .class(css(blockAccountHealth.score))
          .children(
            h.div
              .key('score-figure')
              .class(css(blockAccountHealth.figure))
              .children(
                h.p
                  .class(css(blockAccountHealth.figureLine))
                  .children(
                    h.span
                      .class(css(blockAccountHealth.scoreNumber, web.scoreTracking))
                      .children(String(ACCOUNT.score)),
                    h.span.class(css(blockAccountHealth.ofHundred)).children('of 100'),
                  ),
                h.p
                  .class(css(blockAccountHealth.statusLine))
                  .children(
                    dot(status),
                    statusLabel[status],
                    h.span
                      .class(css(blockChromeWeb.srOnly))
                      .children(`. Down ${scoreDrop(period)} points in ${period} days.`),
                  ),
              ),
            h.div
              .key('renewal')
              .class(css(blockAccountHealth.renewal))
              .children(
                h.p
                  .class(css(blockAccountHealth.renewText))
                  .children(`Renews ${ACCOUNT.renews.label}, ${ACCOUNT.renews.daysLeft} days left`),
                h.div
                  .class(css(blockAccountHealth.track))
                  .attr('role', 'img')
                  .attr('aria-label', `${elapsed.toFixed(0)}% of the plan term has passed`)
                  .children(
                    h.div
                      .key('fill')
                      .class(css(blockAccountHealth.fill))
                      .style({ width: `${elapsed}%` }),
                    h.div
                      .key('tick')
                      .class(css(blockAccountHealth.tick))
                      .style({ left: `${elapsed}%` }),
                  ),
              ),
          ),
        h.div
          .key('signals')
          .attr('role', 'list')
          .attr('aria-label', 'Signals')
          .class(css(blockAccountHealth.signals))
          .children(SIGNALS.map(signalRow)),
        h.div
          .key('notes')
          .class(css(blockAccountHealth.notes))
          .children(
            h.div
              .key('summary')
              .class(css(blockAccountHealth.cell, blockAccountHealth.cellRule))
              .children(
                h.div.class(css(blockAccountHealth.summaryRow)).children(
                  Icon(h, { icon: Sparkles, size: 16, className: css(blockAccountHealth.sparkle) }),
                  h.p
                    .attr('aria-live', 'polite')
                    .class(
                      css(
                        blockAccountHealth.summary,
                        web.fade,
                        writing && blockAccountHealth.summaryDim,
                      ),
                    )
                    .children(summary),
                  h.span
                    .class(css(blockChromeWeb.srOnly))
                    .children(writing ? 'Writing a new summary' : ''),
                ),
                h.div.class(css(blockAccountHealth.actions)).children(
                  h.button
                    .attr('type', 'button')
                    .disabled(writing)
                    .class(
                      button(
                        blockChrome.outline,
                        blockChromeWeb.hoverFill,
                        writing && blockChrome.disabled,
                        writing && blockChromeWeb.disabled,
                      ),
                    )
                    .on('click', Message.Rewrite())
                    .children(
                      Icon(h, {
                        icon: RotateCw,
                        size: 16,
                        className: css(writing && web.spin),
                      }),
                      writing ? 'Writing' : 'Write again',
                    ),
                ),
              ),
            h.div
              .key('next')
              .class(css(blockAccountHealth.cell))
              .children(
                h.div.children(
                  h.h3.class(css(blockChromeWeb.srOnly)).children('Next step'),
                  h.p.class(css(blockAccountHealth.nextStep)).children(ACCOUNT.nextStep),
                ),
                h.div.class(css(blockAccountHealth.actions)).children(
                  added
                    ? h.button
                        .key('added')
                        .attr('type', 'button')
                        .attr('aria-live', 'polite')
                        .disabled(true)
                        .class(
                          button(
                            blockChrome.secondary,
                            blockChrome.disabled,
                            blockChromeWeb.disabled,
                          ),
                        )
                        .children(Icon(h, { icon: Check, size: 16 }), 'Added to my tasks')
                    : h.button
                        .key('add')
                        .attr('type', 'button')
                        .class(button(blockChrome.primary))
                        .on('click', Message.AddedTask())
                        .children(Icon(h, { icon: Plus, size: 16 }), 'Add to my tasks'),
                ),
              ),
          ),
      );
  },
});

/**
 * One account's health: a score, the renewal date and five signals with a
 * trend each, a written summary and a next step. The 30 and 90 day picker
 * changes every figure and trend; "Write again" writes a new summary.
 */
export function BlockAccountHealth<M>(h: Html.H<M>, options: BlockAccountHealthOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
