import { withAlpha } from '@repo/design-system/ui/block-colors';
import {
  ALERT_VIOLET,
  CLINIC,
  FORECAST,
  MAX_PCT,
  MIN_PCT,
  ROWS,
  SPEND_BLUE,
  SPENT,
  TICKS,
  usd,
} from '@repo/design-system/ui/block-spend-alert-data';
import type { BlockSpendAlertOptions } from '@repo/design-system/ui/block-spend-alert-options';
import {
  BlockSpendAlertMessage as Message,
  blockSpendAlertSpec,
  blockSpendAlertState,
  blockSpendAlertView,
} from '@repo/design-system/ui/block-spend-alert-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Badge } from '@repo/design-system/ui/web/badge';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { alertDrag } from '@repo/design-system/ui/web/internal/block-spend-alert-mount';
import { blockSpendAlertWeb as web } from '@repo/design-system/ui/web/internal/block-spend-alert.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Switch } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const onSpendKey = ({ key, shift }: { readonly key: string; readonly shift: boolean }) => {
  const step = shift ? 10 : 1;
  let msg: typeof Message.Type | undefined;
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp': {
      msg = Message.NudgedAlert({ delta: step });
      break;
    }
    case 'ArrowLeft':
    case 'ArrowDown': {
      msg = Message.NudgedAlert({ delta: -step });
      break;
    }
    case 'PageUp': {
      msg = Message.NudgedAlert({ delta: 10 });
      break;
    }
    case 'PageDown': {
      msg = Message.NudgedAlert({ delta: -10 });
      break;
    }
    case 'Home': {
      msg = Message.MovedAlert({ pct: MIN_PCT });
      break;
    }
    case 'End': {
      msg = Message.MovedAlert({ pct: MAX_PCT });
      break;
    }
    default: {
      break;
    }
  }
  return msg;
};

const Control = Html.component(blockSpendAlertSpec).make({
  ...blockSpendAlertState,
  view: (h, model) => {
    const { budget, alertAmount, barMax, at, status, channels } = blockSpendAlertView(model);

    const stat = (label: string, value: string, color?: string) =>
      h.div.class(css(web.stat)).children(
        h.span.class(css(web.statLabel)).children(label),
        h.span
          .class(css(web.statValue, blockChromeWeb.tabular))
          .style(color ? { color } : {})
          .children(RollingNumber(h, { key: `stat-${label}`, text: value })),
      );

    return h.section
      .attr('aria-label', 'Reminder text budget')
      .class(css(blockChrome.card), h.props.className)
      .children(
        h.header
          .class(css(blockChrome.header))
          .children(
            h.div
              .class(css(blockChrome.headerLead))
              .children(
                h.h2.class(css(blockChrome.title)).children('Reminder text budget'),
                h.p
                  .class(css(blockChrome.subtitle))
                  .children('Harbour Street clinic, every practitioner'),
              ),
            Badge(h, { variant: status.variant, size: 'lg', label: status.label }).attr(
              'role',
              'status',
            ),
          ),
        h.div.class(css(web.body)).children(
          h.div.class(css(web.topRow)).children(
            h.div.children(
              h.label
                .attr('for', 'spend-alert-budget')
                .class(css(web.budgetLabel))
                .children('Monthly budget'),
              h.div.class(css(web.budgetRow)).children(
                h.span.attr('aria-hidden', 'true').class(css(web.dollar)).children('$'),
                Input(h, {})
                  .attrs({
                    id: 'spend-alert-budget',
                    inputmode: 'numeric',
                    autocomplete: 'off',
                  })
                  .class(css(web.budgetInput, blockChromeWeb.tabular))
                  .value(model.budget)
                  .on('input', ({ value }: { readonly value: string }) =>
                    Message.EditedBudget({ value }),
                  ),
              ),
              h.p.class(css(web.resetHint)).children('Resets on Dec 1'),
            ),
            h.div
              .class(css(web.stats))
              .children(
                stat('Spent', usd(SPENT)),
                stat('Forecast', usd(FORECAST)),
                stat('Alert at', `${model.alertPct}%`, ALERT_VIOLET),
              ),
          ),
          h.div.class(css(web.barSection)).children(
            h.div.class(css(web.barTrackWrap)).children(
              h.div
                .class(css(web.barDragArea))
                .onMount(alertDrag({ scale: barMax / budget }))
                .children(
                  h.div
                    .class(css(web.barRail))
                    .style({ backgroundColor: withAlpha(SPEND_BLUE, 0.25) })
                    .children(
                      h.div
                        .class(css(web.barFill))
                        .style({ width: `${at(SPENT)}%`, backgroundColor: SPEND_BLUE }),
                      TICKS.map((t) =>
                        h.span
                          .key(`tick-${t}`)
                          .attr('aria-hidden', 'true')
                          .class(css(web.barTick, t === 100 && web.barTickEnd))
                          .style({ left: `${at((budget * t) / 100)}%` }),
                      ),
                    ),
                  h.div
                    .attrs({
                      role: 'slider',
                      tabindex: '0',
                      'aria-label': 'Alert threshold',
                      'aria-orientation': 'horizontal',
                      'aria-valuemin': String(MIN_PCT),
                      'aria-valuemax': String(MAX_PCT),
                      'aria-valuenow': String(model.alertPct),
                      'aria-valuetext': `${model.alertPct}% of the budget, ${usd(alertAmount)}`,
                    })
                    .class(css(web.sliderHandle))
                    .style({ left: `${at(alertAmount)}%` })
                    .on('keydown', onSpendKey, { preventDefault: true })
                    .children(
                      h.span.class(css(web.handleLine)).style({ backgroundColor: ALERT_VIOLET }),
                      h.span.class(css(web.handleKnob)).style({ borderColor: ALERT_VIOLET }),
                    ),
                ),
              h.div
                .attr('aria-hidden', 'true')
                .class(css(web.tickLabels))
                .children(
                  TICKS.map((t) =>
                    h.span
                      .key(`tick-label-${t}`)
                      .class(css(web.tickLabel))
                      .style({ left: `${at((budget * t) / 100)}%` })
                      .children(`${t}%`),
                  ),
                ),
            ),
            h.ul
              .class(css(web.legend))
              .children(
                h.li
                  .class(css(web.legendItem))
                  .children(
                    h.span.class(css(web.legendDot)).style({ backgroundColor: SPEND_BLUE }),
                    `Spent, ${usd(SPENT)}`,
                  ),
                h.li
                  .class(css(web.legendItem))
                  .children(
                    h.span
                      .class(css(web.legendDot))
                      .style({ backgroundColor: withAlpha(SPEND_BLUE, 0.25) }),
                    `Forecast, ${usd(FORECAST)}`,
                  ),
                h.li
                  .class(css(web.legendItem))
                  .children(
                    h.span.class(css(web.legendLine)).style({ backgroundColor: ALERT_VIOLET }),
                    `Alert, ${usd(alertAmount)}`,
                  ),
              ),
          ),
          h.h3.class(css(web.sectionHeading)).children('Send the alert to'),
          h.ul.class(css(web.rowList)).children(
            ROWS.map((r, i) =>
              h.li
                .key(r.id)
                .class(css(web.row, i < ROWS.length - 1 && web.rowRule))
                .children(
                  Icon(h, { icon: r.icon, size: 14, className: css(web.rowIcon) }),
                  h.div
                    .class(css(web.rowLead))
                    .children(
                      h.span
                        .attr('id', `spend-alert-row-${r.id}`)
                        .class(css(web.rowTitle))
                        .children(r.title),
                      h.span.class(css(web.rowDetail)).children(r.detail),
                    ),
                  Switch(h, {
                    key: `spend-alert-${r.id}`,
                    checked: model.on.includes(r.id),
                    onCheckedChange: (on) => Message.ToggledRow({ id: r.id, on }),
                    attrs: { 'aria-labelledby': `spend-alert-row-${r.id}` },
                  }),
                ),
            ),
          ),
          h.h3.class(css(web.sectionHeading)).children('Message preview'),
          h.div
            .attr('aria-live', 'polite')
            .class(css(web.previewBox))
            .children(
              h.p
                .class(css(web.previewTo))
                .children(channels.length === 0 ? 'No channel is on' : `To ${channels.join(', ')}`),
              h.p
                .class(css(web.previewBody))
                .children(
                  `${CLINIC} has reached ${model.alertPct}% (${usd(alertAmount)}) of its ${usd(budget)} reminder text budget for November. At this pace the month ends near ${usd(FORECAST)}.`,
                ),
            ),
        ),
      );
  },
});

/**
 * Budget alert: set a monthly budget, drag the alert line on the spend bar,
 * and choose who hears about it.
 */
export function BlockSpendAlert<M>(h: Html.H<M>, options: BlockSpendAlertOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
