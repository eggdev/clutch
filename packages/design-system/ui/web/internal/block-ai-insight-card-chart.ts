import { toneColors } from '@repo/design-system/ui/agent-kit';
import {
  DAYS,
  LAST_WEEK,
  PLOT_LABEL,
  PREVIOUS_OPACITY,
  THIS_WEEK,
  dayAnnouncement,
  driverColor,
  insightPlot,
  wordsOf,
} from '@repo/design-system/ui/block-ai-insight-card-data';
import { InsightMessage as Message } from '@repo/design-system/ui/block-ai-insight-card-state';
import type { insightView } from '@repo/design-system/ui/block-ai-insight-card-state';
import { blockAiInsightCard as styles } from '@repo/design-system/ui/styles/block-ai-insight-card';
import { css, srOnly } from '@repo/design-system/ui/web/internal/agent-kit';
import { insightPlotTrack } from '@repo/design-system/ui/web/internal/block-ai-insight-card-mount';
import { blockAiInsightCardWeb as web } from '@repo/design-system/ui/web/internal/block-ai-insight-card.stylex';
import type { Html } from 'effect/ui/html';

type H = Html.H<typeof Message.Type>;
type View = ReturnType<typeof insightView>;

const BLUE = toneColors.blue.solid;
const MUTED = `color-mix(in oklch, var(--fg-muted) ${PREVIOUS_OPACITY * 100}%, transparent)`;
const plot = insightPlot(100, 100);
const FILL_ID = 'insight-card-fill';

const KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End']);

const move = (key: string, shift: boolean, at: number): number => {
  const last = DAYS.length - 1;
  const from = at >= 0 ? at : last;
  const step = shift ? 4 : 1;
  switch (key) {
    case 'ArrowLeft':
    case 'ArrowDown': {
      return Math.max(0, from - step);
    }
    case 'ArrowRight':
    case 'ArrowUp': {
      return Math.min(last, from + step);
    }
    case 'Home': {
      return 0;
    }
    default: {
      return last;
    }
  }
};

const series = (h: H) =>
  h.svg
    .attrs({ viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' })
    .class(css(web.svg))
    .children(
      h.defs.children(
        h.linearGradient
          .attrs({ id: FILL_ID, x1: '0', x2: '0', y1: '0', y2: '1' })
          .children(
            h.stop.attrs({ offset: '0%', 'stop-color': BLUE, 'stop-opacity': '0.14' }),
            h.stop.attrs({ offset: '100%', 'stop-color': BLUE, 'stop-opacity': '0.1' }),
          ),
      ),
      h.path.key('area').attrs({ d: plot.area, fill: `url(#${FILL_ID})`, stroke: 'none' }),
      h.path.key('last').attrs({
        d: plot.lastLine,
        fill: 'none',
        stroke: MUTED,
        'stroke-width': '1.25',
        'stroke-dasharray': '3 3',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'vector-effect': 'non-scaling-stroke',
      }),
      h.path.key('this').attrs({
        d: plot.thisLine,
        fill: 'none',
        stroke: BLUE,
        'stroke-width': '1.75',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'vector-effect': 'non-scaling-stroke',
      }),
    );

export const percent = (n: number) => `${n}%`;

const markers = (h: H, v: View, tick: number) =>
  v.drivers.map((d, i) => {
    const done = v.done(i);
    const started = v.started(i) || wordsOf(tick, 1 + i * 2) > 0;
    return h.span
      .key(`marker-${i}`)
      .attr('aria-hidden', 'true')
      .class(css(styles.marker, web.marker, !(v.open && started) && web.markerHidden))
      .style({
        left: percent((plot.x(d.day) / 100) * 100),
        top: `calc(${plot.y(THIS_WEEK[d.day] ?? 0)}% - var(--spacing) * 4.5)`,
        ...(done ? { backgroundColor: driverColor(d), color: 'var(--bg)' } : {}),
      })
      .children(String(i + 1));
  });

const tooltip = (h: H, day: number) => {
  const x = plot.x(day);
  const row = (id: string, label: string, value: number, color: string, dashed: boolean) =>
    h.div
      .key(id)
      .class(css(styles.tipRow))
      .children(
        h.span.class(css(styles.tipLabel)).children(
          h.span
            .attr('aria-hidden', 'true')
            .class(css(dashed ? styles.swatchDashed : styles.swatch))
            .style({ borderColor: color }),
          label,
        ),
        h.span.class(css(styles.tipValue)).children(`${value} visits`),
      );
  return [
    h.span
      .key('crosshair')
      .attr('aria-hidden', 'true')
      .class(css(web.crosshair))
      .style({
        left: percent(x),
        backgroundImage:
          'linear-gradient(to bottom, transparent, var(--fg-muted) 20%, var(--fg-muted) 80%, transparent)',
      }),
    h.span
      .key('dot-last')
      .attr('aria-hidden', 'true')
      .class(css(web.dot))
      .style({
        left: percent(x),
        top: percent(plot.y(LAST_WEEK[day] ?? 0)),
        backgroundColor: MUTED,
        boxShadow: '0 0 0 2px var(--surface)',
      }),
    h.span
      .key('dot-this')
      .attr('aria-hidden', 'true')
      .class(css(web.dot))
      .style({
        left: percent(x),
        top: percent(plot.y(THIS_WEEK[day] ?? 0)),
        backgroundColor: BLUE,
        boxShadow: `0 0 0 2px var(--surface), 0 0 0 5px ${toneColors.blue.dim}`,
      }),
    h.div
      .key('tip')
      .attr('role', 'presentation')
      .class(css(styles.tip, web.tip))
      .style(x > 55 ? { right: `calc(${100 - x}% + 12px)` } : { left: `calc(${x}% + 12px)` })
      .children(
        h.p.class(css(styles.tipTitle)).children(DAYS[day] ?? ''),
        h.div
          .class(css(styles.tipRows))
          .children(
            row('this', 'This week', THIS_WEEK[day] ?? 0, BLUE, false),
            row('last', 'Last week', LAST_WEEK[day] ?? 0, MUTED, true),
          ),
      ),
  ];
};

const dayAlign = (i: number) => {
  if (i === 0) {
    return web.start;
  }
  return i === DAYS.length - 1 ? web.end : web.center;
};

export const chart = (h: H, v: View, tick: number, day: number) =>
  h.div
    .key('chart')
    .attrs({ role: 'application', tabindex: '0', 'aria-label': PLOT_LABEL })
    .class(css(styles.chart, web.chart))
    .onMount(insightPlotTrack({}))
    .on('focus', Message.Hovered({ index: day < 0 ? DAYS.length - 1 : day }))
    .on('blur', Message.Hovered({ index: -1 }))
    .on(
      'keydown',
      ({ key, shift }) =>
        KEYS.has(key) ? Message.Hovered({ index: move(key, shift, day) }) : undefined,
      { preventDefault: true },
    )
    .children(
      h.div
        .class(css(styles.plot))
        .children(series(h), markers(h, v, tick), day < 0 ? undefined : tooltip(h, day)),
      DAYS.map((label, i) =>
        h.span
          .key(`day-${label}`)
          .attr('aria-hidden', 'true')
          .class(css(styles.dayLabel, dayAlign(i)))
          .style(i === 0 || i === DAYS.length - 1 ? {} : { left: percent(plot.x(i)) })
          .children(label),
      ),
      h.span
        .attr('aria-live', 'polite')
        .class(srOnly)
        .children(day < 0 ? '' : dayAnnouncement(day)),
    );

export const legend = (h: H) =>
  h.div
    .attr('aria-hidden', 'true')
    .class(css(styles.legend))
    .children(
      h.span
        .class(css(styles.legendItem))
        .children(h.span.class(css(styles.swatch)).style({ borderColor: BLUE }), 'This week'),
      h.span
        .class(css(styles.legendItem))
        .children(
          h.span.class(css(styles.swatchDashed)).style({ borderColor: MUTED }),
          'Last week',
        ),
    );
