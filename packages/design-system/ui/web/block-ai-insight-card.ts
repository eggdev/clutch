import { toneColors } from '@repo/design-system/ui/agent-kit';
import {
  CHANGE,
  DRIVERS,
  FOLLOW_UPS,
  SEGMENTS,
  TOTAL,
  WIDEST,
  driverColor,
  shown,
  signed,
  wordsOf,
} from '@repo/design-system/ui/block-ai-insight-card-data';
import type { BlockAiInsightCardOptions } from '@repo/design-system/ui/block-ai-insight-card-options';
import {
  InsightMessage as Message,
  insightSpec,
  insightState,
  insightView,
} from '@repo/design-system/ui/block-ai-insight-card-state';
import { blockAiInsightCard as styles } from '@repo/design-system/ui/styles/block-ai-insight-card';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Icon } from '@repo/design-system/ui/web/icon';
import {
  Caret,
  StopGlyph,
  agentButton,
  css,
  srOnly,
} from '@repo/design-system/ui/web/internal/agent-kit';
import {
  chart,
  legend,
  percent,
} from '@repo/design-system/ui/web/internal/block-ai-insight-card-chart';
import { blockAiInsightCardWeb as web } from '@repo/design-system/ui/web/internal/block-ai-insight-card.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Html } from 'effect/ui/html';
import { ArrowUp, RotateCcw, Sparkles } from 'lucide';

type H = Html.H<typeof Message.Type>;
type View = ReturnType<typeof insightView>;

const action = (h: H, v: View) => {
  if (v.streaming) {
    return agentButton(h, { variant: 'primary', height: 8, pad: 3 })
      .key('act')
      .attr('aria-label', 'Stop explaining')
      .on('click', Message.Stopped())
      .children(StopGlyph(h), 'Stop');
  }
  return v.open
    ? agentButton(h, { variant: 'outline', height: 8, pad: 3 })
        .key('act')
        .on('click', Message.Hidden())
        .children(Icon(h, { icon: Sparkles, size: 16 }), 'Hide')
    : agentButton(h, { variant: 'primary', height: 8, pad: 3 })
        .key('act')
        .attr('aria-label', 'Explain why booked visits moved')
        .on('click', Message.Explained())
        .children(Icon(h, { icon: Sparkles, size: 16 }), 'Explain');
};

const driver = (h: H, i: number, tick: number, v: View) => {
  const d = DRIVERS[i];
  if (d === undefined) {
    return '';
  }
  const titleAt = 1 + i * 2;
  const detailAt = 2 + i * 2;
  const started = wordsOf(tick, titleAt) > 0;
  const done = v.done(i);
  return h.li
    .key(`driver-${i}`)
    .class(css(styles.driver, web.driver, !started && web.driverHidden))
    .children(
      h.span
        .attr('aria-hidden', 'true')
        .class(css(styles.number, web.number, done && styles.numberDone))
        .style(done ? { backgroundColor: driverColor(d) } : {})
        .children(String(i + 1)),
      h.div.class(css(styles.driverBody)).children(
        h.div.class(css(styles.driverRow)).children(
          h.div
            .class(css(styles.driverText))
            .children(
              h.p.class(css(styles.driverTitle)).children(shown(tick, titleAt)),
              h.p.class(css(styles.driverDetail)).children(shown(tick, detailAt)),
            ),
          h.span
            .class(css(styles.driverValue, web.value, !done && web.valueHidden))
            .style({ color: d.value < 0 ? toneColors.orange.solid : toneColors.green.solid })
            .children(signed(d.value), h.span.class(srOnly).children(' visits')),
        ),
        h.div
          .attr('aria-hidden', 'true')
          .class(css(styles.bar))
          .children(
            h.div.class(css(styles.barFill, web.barFill)).style({
              backgroundColor: driverColor(d),
              width: done ? percent((Math.abs(d.value) / WIDEST) * 100) : '0%',
            }),
          ),
      ),
    );
};

const explanation = (h: H, v: View, model: { tick: number; follow: number; followOn: boolean }) =>
  h.div
    .key('explanation')
    .class(css(styles.explanation))
    .children(
      h.div.class(css(styles.lead)).children(
        Icon(h, {
          icon: Sparkles,
          size: 16,
          color: 'var(--accent)',
          className: css(styles.sparkle),
        }),
        h.p
          .class(css(styles.summary))
          .children(
            shown(model.tick, 0),
            v.streaming && wordsOf(model.tick, 0) < (SEGMENTS[0]?.length ?? 0) ? Caret(h) : '',
          ),
      ),
      h.div
        .class(css(styles.movers))
        .children(
          h.p.class(css(styles.moversLabel)).children('What moved it'),
          h.ol
            .class(css(styles.drivers, web.plain))
            .children(DRIVERS.map((_, i) => driver(h, i, model.tick, v))),
        ),
      h.div.class(css(styles.asks)).children(
        FOLLOW_UPS.map((f, i) =>
          agentButton(h, {
            variant: 'outline',
            height: 9,
            pad: 3,
            disabled: !v.askable,
            extra: [model.follow === i && styles.asked],
          })
            .key(`follow-${i}`)
            .attr('aria-pressed', model.follow === i ? 'true' : 'false')
            .attr('disabled', v.askable ? undefined : '')
            .on('click', Message.Asked({ index: i }))
            .children(f.q),
        ),
        h.span.class(css(styles.retry)).children(
          agentButton(h, { variant: 'ghost', height: 9, pad: 3 })
            .attr('aria-disabled', v.streaming ? 'true' : undefined)
            .on('click', Message.Explained())
            .children(Icon(h, { icon: RotateCcw, size: 16 }), 'Retry'),
        ),
      ),
      model.follow >= 0
        ? h.p
            .key(`answer-${model.follow}`)
            .attr('aria-live', 'polite')
            .class(css(styles.answer))
            .children(v.followText, model.followOn ? Caret(h) : '')
        : '',
    );

const Control = Html.component(insightSpec).make({
  ...insightState,
  view: (h, model) => {
    const v = insightView(model);
    return h.section
      .attr('aria-label', 'Booked visits this week')
      .class(css(blockChrome.card), h.props.className)
      .on('keydown', ({ key }) => (key === 'Escape' && v.busy ? Message.Stopped() : undefined), {
        preventDefault: false,
      })
      .children(
        h.div.class(css(styles.top)).children(
          h.div.class(css(styles.headRow)).children(
            h.div.children(
              h.p.class(css(styles.label)).children('Booked visits this week'),
              h.div.class(css(styles.figures)).children(
                RollingNumber(h, {
                  key: 'total',
                  text: new Intl.NumberFormat('en-US').format(TOTAL),
                  className: css(styles.total),
                }),
                h.span
                  .class(css(styles.change))
                  .style({ color: toneColors.green.solid })
                  .children(
                    Icon(h, { icon: ArrowUp, size: 14 }),
                    h.span.class(srOnly).children('Up'),
                    `${CHANGE.toFixed(1)}%`,
                  ),
                h.span.class(css(styles.note)).children('on last week'),
              ),
            ),
            action(h, v),
          ),
          chart(h, v, model.tick, v.hoverDay),
          legend(h),
        ),
        h.p.attr('role', 'status').class(srOnly).children(v.status),
        v.open ? explanation(h, v, model) : '',
      );
  },
});

/**
 * An explained figure: a headline number and a two-week chart, and a button
 * that asks why the number moved. The explanation is canned sample text that
 * arrives one word at a time on a beat the model asks for only while a reply
 * is coming; Stop or Escape ends the beat at once. Each reason fills in with
 * its bar as its words arrive, and three follow-up questions have answers of
 * their own. Arrow keys read each day of the chart.
 */
export function BlockAiInsightCard<M>(h: Html.H<M>, options: BlockAiInsightCardOptions = {}) {
  const reducedMotion =
    options.reducedMotion ??
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
      reducedMotion,
    },
  });
}
