import { SPARK, sparkPath } from '@repo/design-system/ui/block-account-health-data';
import type {
  AccountSignal,
  BlockAccountHealthOptions,
} from '@repo/design-system/ui/block-account-health-options';
import {
  BlockAccountHealthMessage as Message,
  blockAccountHealthEmit,
  blockAccountHealthProps,
  blockAccountHealthSpec,
  blockAccountHealthState,
  blockAccountHealthView,
} from '@repo/design-system/ui/block-account-health-state';
import type { Status } from '@repo/design-system/ui/block-colors';
import {
  accountStatusDot,
  blockAccountHealth,
} from '@repo/design-system/ui/styles/block-account-health';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { BlockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockAccountHealthWeb as web } from '@repo/design-system/ui/web/internal/block-account-health.stylex';
import { StatusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowDown, ArrowUp, Check, CircleAlert, Plus, RotateCw, Sparkles } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockAccountHealthSpec).make({
  ...blockAccountHealthState,
  view: (h, model) => {
    const p = h.props;
    const v = blockAccountHealthView(p, model);
    const { labels: words, period, status, statusWord, elapsed } = v;
    const { summary, writing, taskAdded: added } = p;
    const titleId = h.id('account-health-title');
    const dot = (value: Status) =>
      h.span
        .attr('aria-hidden', 'true')
        .class(css(blockAccountHealth.dot, accountStatusDot[value]));
    const button = (...looks: ReadonlyArray<stylex.StyleXStyles | false>) =>
      css(
        blockChrome.button,
        blockChrome.h9,
        blockAccountHealth.action,
        blockChromeWeb.interactive,
        blockChromeWeb.nowrap,
        ...looks,
      );

    const signalRow = (s: AccountSignal) => {
      const delta = s.change;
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
                    d: sparkPath(s.trend),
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
              h.span.class(css(blockChromeWeb.srOnly)).children(up ? words.up : words.down),
              RollingNumber(h, { key: `delta-${s.id}`, text: v.changeText(delta) }),
            ),
          h.span
            .key('status')
            .class(css(blockAccountHealth.statusCell))
            .children(
              dot(s.status),
              h.span.class(css(blockAccountHealth.statusText)).children(statusWord[s.status]),
            ),
        );
    };

    const addButton = (done: boolean) =>
      done
        ? h.button
            .key('added')
            .attr('type', 'button')
            .attr('aria-live', 'polite')
            .disabled(true)
            .class(button(blockChrome.secondary, blockChrome.disabled, blockChromeWeb.disabled))
            .children(Icon(h, { icon: Check, size: 16 }), words.taskAdded)
        : h.button
            .key('add')
            .attr('type', 'button')
            .attr('aria-busy', p.addingTask ? 'true' : undefined)
            .disabled(p.addingTask)
            .class(
              button(
                blockChrome.primary,
                p.addingTask && blockChrome.disabled,
                p.addingTask && blockChromeWeb.disabled,
              ),
            )
            .on('click', Message.AddedTask())
            .children(
              Icon(h, { icon: Plus, size: 16 }),
              p.addingTask ? words.addingTask : words.addTask,
            );

    const header = h.header.class(css(blockAccountHealth.header)).children(
      h.div
        .key('title')
        .class(css(blockAccountHealth.titleBlock))
        .children(
          h.h2.attr('id', titleId).class(css(blockChrome.title)).children(p.title),
          p.subtitle === '' ? '' : h.p.class(css(blockChrome.subtitle)).children(p.subtitle),
        ),
      h.div
        .key('controls')
        .class(css(blockAccountHealth.controls))
        .children(
          BlockRangePicker(h, {
            key: 'account-health-period',
            label: words.period,
            options: p.periods,
            value: period,
            onChange: (value) => Message.ChangedPeriod({ value }),
          }),
        ),
    );
    if (p.status !== 'ready' || p.signals.length === 0) {
      return h.section
        .attr('aria-labelledby', titleId)
        .attr('aria-busy', p.status === 'loading' ? 'true' : 'false')
        .class(css(blockChrome.card), p.className)
        .children(
          header,
          StatusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry ? Message.Retried() : undefined,
            empty: p.empty,
            isEmpty: p.signals.length === 0,
            labels: words,
            rows: 5,
            ready: () => h.div.key('none'),
          }),
        );
    }

    return h.section
      .attr('aria-labelledby', titleId)
      .class(css(blockChrome.card), p.className)
      .children(
        header,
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
                      .children(v.score),
                    h.span.class(css(blockAccountHealth.ofHundred)).children(words.ofHundred),
                  ),
                h.p
                  .class(css(blockAccountHealth.statusLine))
                  .children(
                    dot(status),
                    statusWord[status],
                    h.span.class(css(blockChromeWeb.srOnly)).children(`. ${v.scoreSentence}`),
                  ),
              ),
            h.div
              .key('renewal')
              .class(css(blockAccountHealth.renewal))
              .children(
                h.p.class(css(blockAccountHealth.renewText)).children(v.renews),
                h.div
                  .class(css(blockAccountHealth.track))
                  .attr('role', 'img')
                  .attr('aria-label', v.termPassed)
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
          .attr('aria-label', words.signals)
          .class(css(blockAccountHealth.signals))
          .children(p.signals.map(signalRow)),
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
                    .children(writing ? words.writingSummary : ''),
                ),
                h.div.class(css(blockAccountHealth.actions)).children(
                  p.canRewrite &&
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
                        writing ? words.writing : words.writeAgain,
                      ),
                ),
              ),
            h.div
              .key('next')
              .class(css(blockAccountHealth.cell))
              .children(
                h.div.children(
                  h.h3.class(css(blockChromeWeb.srOnly)).children(words.nextStep),
                  h.p.class(css(blockAccountHealth.nextStep)).children(p.nextStep),
                ),
                h.div
                  .class(css(blockAccountHealth.actions))
                  .children(!added && !p.canAddTask ? '' : addButton(added)),
                p.taskError !== '' &&
                  !added &&
                  !p.addingTask &&
                  h.p
                    .key('task-error')
                    .attr('role', 'alert')
                    .class(css(blockAccountHealth.taskError))
                    .children(Icon(h, { icon: CircleAlert, size: 16 }), p.taskError),
              ),
          ),
      );
  },
});

/**
 * One account's health: a score, the renewal date and its signals with a
 * trend each over the period picked, a written summary and a next step.
 */
export function BlockAccountHealth<M>(h: Html.H<M>, options: BlockAccountHealthOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: blockAccountHealthProps(options),
    onEmit: blockAccountHealthEmit(options),
  });
}
