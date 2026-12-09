import type { BarChartOptions } from '@repo/design-system/ui/cartesian-chart-options';
import { barScene, barTooltip, locateBar, stepBar } from '@repo/design-system/ui/cartesian-scene';
import type { BarScene } from '@repo/design-system/ui/cartesian-scene';
import {
  CartesianMessage,
  barChartProps,
  cartesianInit,
  cartesianSpec,
  cartesianSubscriptions,
  cartesianUpdate,
  chartSummary,
  dataRole,
} from '@repo/design-system/ui/cartesian-state';
import type { CartesianProps } from '@repo/design-system/ui/cartesian-state';
import { chartFrame } from '@repo/design-system/ui/chart-frame';
import { chartCard, plotBox, roleColor } from '@repo/design-system/ui/web/internal/chart-frame';
import { chartFrameStyles as styles } from '@repo/design-system/ui/web/internal/chart-frame.stylex';
import {
  measureChartTip,
  observeChart,
  prefersReducedMotion,
} from '@repo/design-system/ui/web/internal/chart-observe';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const css = (...parts: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...parts).className;
const clear = CartesianMessage.Hover({ index: -1, x: 0, y: 0 });

const BarControl = Html.component(cartesianSpec).make({
  init: cartesianInit,
  update: cartesianUpdate(locateBar),
  subscriptions: cartesianSubscriptions,
  parts: (p, model) => {
    const scene = barScene(p.props, model);
    return {
      scene,
      summaryId: p.id('summary'),
      plot: p.part('div', (el) =>
        el
          .onMount(
            observeChart({
              texts: [...p.props.rows.flatMap((r) => [r.tick, ...r.texts]), ...p.props.valueTicks],
            }),
          )
          .on('pointerleave', clear),
      ),
      svg: p.part('svg', (el) =>
        el
          .on('focus', CartesianMessage.Hover(stepBar(scene, p.props.rows.length, 0)))
          .on('blur', clear)
          .on('keydown', (e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
              return CartesianMessage.Hover(stepBar(scene, p.props.rows.length, -1));
            }
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
              return CartesianMessage.Hover(stepBar(scene, p.props.rows.length, 1));
            }
            return e.key === 'Escape' ? clear : undefined;
          }),
      ),
      tip: p.part('div', (el) => el.onMount(measureChartTip({}))),
    };
  },
});

/** The hovered category's tooltip: where it sits and what it lists. */
function tooltip<M>(h: Html.H<M>, options: BarChartOptions<M>, props: CartesianProps, s: BarScene) {
  const row = s.focus;
  const settings = options.tooltip === false ? undefined : (options.tooltip ?? {});
  if (row === undefined || settings === undefined) {
    return null;
  }
  const indicator = settings.indicator ?? 'dot';
  const heading = settings.heading === false ? undefined : (settings.heading ?? row.heading);
  const place = barTooltip(s, { width: 140, height: 24 + 20 * (row.values.length + 1) });
  if (place === undefined) {
    return null;
  }
  return {
    style: {
      [place.right ? 'right' : 'left']: `${(place.right ? s.width - place.x : place.x) + 10}px`,
      [place.bottom ? 'bottom' : 'top']: `${(place.bottom ? s.height - place.y : place.y) + 10}px`,
    },
    children: [
      heading !== undefined && h.div.class(css(styles.tipHeading)).children(heading),
      props.series.map((series, j) => {
        const fill = roleColor(dataRole(row.token ?? series.token));
        return h.div
          .key(series.label)
          .class(css(styles.tipLine))
          .children(
            h.span
              .class(css(styles.key, styles.muted))
              .children(
                indicator !== 'none' &&
                  h.span
                    .class(
                      css(
                        styles.swatch,
                        indicator === 'line' && styles.line,
                        indicator === 'dashed' && styles.dashed,
                      ),
                    )
                    .style(
                      indicator === 'dashed' ? { borderColor: fill } : { backgroundColor: fill },
                    ),
                series.label,
              ),
            h.span.class(css(styles.value)).children(row.texts[j] ?? ''),
          );
      }),
    ],
  };
}

/**
 * Bars of one or more series across categories, grouped or stacked, upright
 * or along the categories. The caller owns the data, the hover and the
 * chosen series; the chart draws its loading, error and empty states.
 */
export function BarChart<M>(h: Html.H<M>, options: BarChartOptions<M>) {
  const frame = chartFrame(options);
  const props = barChartProps(options, prefersReducedMotion());
  return chartCard(h, options, frame, () =>
    BarControl(h, {
      key: options.key,
      props,
      onEmit: {
        HoverChanged: ({ index }) => options.onHoverChange?.(index < 0 ? null : index),
      },
      view: (parts) => {
        const s = parts.scene;
        const tip = tooltip(h, options, props, s);
        return parts.plot(plotBox(h, options.height)).children(
          parts
            .svg(
              h.svg.class(css(styles.svg)).attrs({
                viewBox: `0 0 ${s.width} ${s.height}`,
                role: 'application',
                'aria-label': options.title,
                'aria-describedby': parts.summaryId,
                tabindex: '0',
              }),
            )
            .children(
              s.grid.map((l, i) =>
                h.line.key(`grid-${i}`).attrs({
                  x1: String(l.x1),
                  y1: String(l.y1),
                  x2: String(l.x2),
                  y2: String(l.y2),
                  stroke: roleColor('line'),
                }),
              ),
              s.cursor &&
                h.rect.attrs({
                  x: String(s.cursor.x),
                  y: String(s.cursor.y),
                  width: String(s.cursor.width),
                  height: String(s.cursor.height),
                  fill: roleColor('hover'),
                }),
              s.bars.map((bar) =>
                h.path
                  .key(bar.key)
                  .class(css(styles.bar))
                  .attrs({
                    d: bar.d,
                    fill: roleColor(dataRole(bar.token)),
                    'fill-opacity': s.hover >= 0 && s.hover !== bar.index ? '0.6' : undefined,
                    stroke: bar.selected ? roleColor(dataRole(bar.token, 'ink')) : undefined,
                    'stroke-width': bar.selected ? '2' : undefined,
                    'stroke-dasharray': bar.selected ? '4' : undefined,
                  }),
              ),
              s.zero &&
                h.line.attrs({
                  x1: String(s.zero.x1),
                  y1: String(s.zero.y1),
                  x2: String(s.zero.x2),
                  y2: String(s.zero.y2),
                  stroke: roleColor('line-strong'),
                }),
              s.texts.map((t, i) =>
                h.svgText
                  .key(`text-${i}`)
                  .attrs({
                    x: String(t.x),
                    y: String(t.y),
                    dy: `${t.dy}em`,
                    'text-anchor': t.anchor,
                    fill: roleColor(t.tone),
                  })
                  .children(t.text),
              ),
            ),
          h.p
            .id(parts.summaryId)
            .class(css(a11y.hidden))
            .children(options.labels?.summary ?? chartSummary(props, 'Bar chart')),
          tip &&
            parts
              .tip(h.div.attr('role', 'tooltip').class(css(styles.tooltip)).style(tip.style))
              .children(...tip.children),
        );
      },
    }),
  );
}
