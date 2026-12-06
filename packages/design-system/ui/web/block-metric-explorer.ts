import {
  METRIC_BLUE,
  METRIC_RANGES,
  clamp,
  fmtMonthDay,
  fmtSignedPct,
  metricChartPaths,
} from '@repo/design-system/ui/block-metric-explorer-data';
import type { BlockMetricExplorerOptions } from '@repo/design-system/ui/block-metric-explorer-options';
import {
  BlockMetricExplorerMessage as Message,
  blockMetricExplorerSpec,
  blockMetricExplorerState,
  blockMetricExplorerView,
} from '@repo/design-system/ui/block-metric-explorer-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { metricExplorerTrack } from '@repo/design-system/ui/web/internal/block-metric-explorer-mount';
import { renderMetricExplorerAside } from '@repo/design-system/ui/web/internal/block-metric-explorer-parts';
import { blockMetricExplorerWeb as web } from '@repo/design-system/ui/web/internal/block-metric-explorer.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

function pillPicker(
  h: Html.H<typeof Message.Type>,
  label: string,
  options: ReadonlyArray<{ readonly value: string; readonly label: string }>,
  current: string,
  onSelect: (value: string) => typeof Message.Type,
) {
  return h.div
    .attr('role', 'radiogroup')
    .attr('aria-label', label)
    .class(css(blockChrome.picker))
    .children(
      options.map((opt) => {
        const active = opt.value === current;
        return h.button
          .key(opt.value)
          .attr('type', 'button')
          .attr('role', 'radio')
          .attr('aria-checked', active ? 'true' : 'false')
          .class(
            css(
              blockChromeWeb.buttonReset,
              blockChromeWeb.interactive,
              blockChrome.pickerItem,
              active && blockChrome.pickerItemOn,
            ),
          )
          .on('click', onSelect(opt.value))
          .children(
            active
              ? h.span
                  .key('ind')
                  .attr('aria-hidden', 'true')
                  .class(css(blockChrome.pickerIndicator))
              : '',
            h.span.class(css(blockChromeWeb.relative)).children(opt.label),
          );
      }),
    );
}

const METRIC_LIST_OPTIONS = [
  { value: 'bookings', label: 'Bookings' },
  { value: 'patients', label: 'New patients' },
  { value: 'noshows', label: 'No-shows' },
  { value: 'rate', label: 'No-show rate' },
] as const;

const Control = Html.component(blockMetricExplorerSpec).make({
  ...blockMetricExplorerState,
  view: (h, model) => {
    const {
      count,
      metric,
      window,
      dates,
      fit,
      ticks,
      last,
      mid,
      pin,
      pinValue,
      shown,
      shownValue,
      diff,
      good,
      pct,
      hasHover,
    } = blockMetricExplorerView(model);

    const { stroke, xOf, yOf } = metricChartPaths(window, fit.min, fit.max, 100, 100);
    const pinDate = pin === null ? undefined : dates[pin];
    const shownDate = dates[shown];
    const hoverIdx = hasHover ? shown : null;
    const hoverX = hoverIdx === null ? 0 : xOf(hoverIdx);
    const hoverY = hoverIdx === null ? 0 : yOf(shownValue);
    const pinX = pin === null ? 0 : xOf(pin);
    const pinY = pin === null || pinValue === null ? 0 : yOf(pinValue);
    const endX = xOf(last);
    const endY = yOf(window[last] ?? 0);

    const describeDiff = (value: number, base: number) =>
      metric.showPct
        ? `${metric.diff(value - base)} (${fmtSignedPct(pct)})`
        : metric.diff(value - base);

    const onChartKey = (key: string) => {
      let msg: typeof Message.Type | undefined;
      if (key === 'ArrowRight') {
        msg = Message.Hovered({ index: clamp(shown + 1, 0, last) });
      } else if (key === 'ArrowLeft') {
        msg = Message.Hovered({ index: clamp(shown - 1, 0, last) });
      } else if (key === 'Home') {
        msg = Message.Hovered({ index: 0 });
      } else if (key === 'End') {
        msg = Message.Hovered({ index: last });
      } else if (key === 'Enter' || key === ' ') {
        msg = Message.Activated({ index: shown });
      } else if (key === 'Escape') {
        msg = Message.Unpinned();
      }
      return msg;
    };

    return h.section
      .class(css(blockChrome.card))
      .attr('aria-labelledby', 'metric-explorer-title')
      .children(
        h.div.class(css(blockChrome.header)).children(
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2
                .attr('id', 'metric-explorer-title')
                .class(css(blockChrome.title))
                .children('Compare two weeks'),
              h.p.class(css(blockChrome.subtitle)).children('Fernhill clinics, updated Oct 31'),
            ),
          pillPicker(h, 'Range', METRIC_RANGES, model.range, (range) =>
            Message.PickedRange({ range }),
          ),
        ),
        h.div
          .class(css(web.pickerRow))
          .children(
            pillPicker(h, 'Metric', METRIC_LIST_OPTIONS, model.metric, (id) =>
              Message.PickedMetric({ metric: id }),
            ),
          ),
        h.div.class(css(web.bodyGrid)).children(
          h.div.class(css(web.chartPane)).children(
            h.h3.class(css(web.chartTitle)).children(metric.title),
            h.div.class(css(web.chartWrap)).children(
              h.div
                .class(css(web.yAxis))
                .attr('aria-hidden', 'true')
                .children(
                  ticks.map((t, i) => {
                    const pctTop = yOf(t);
                    return h.span
                      .key(`y${i}`)
                      .class(css(web.yLabel))
                      .style({ top: `${pctTop}%` })
                      .children(metric.format(t));
                  }),
                ),
              h.div
                .class(css(web.plotArea))
                .attr('tabindex', '0')
                .attr('role', 'application')
                .attr(
                  'aria-label',
                  `${metric.title}. Arrow keys read each week, Enter pins the week, Escape clears the pin.`,
                )
                .on('keydown', ({ key }) => onChartKey(key))
                .onMount(metricExplorerTrack({ count }))
                .children(
                  h.svg
                    .attrs({
                      viewBox: '0 0 100 100',
                      preserveAspectRatio: 'none',
                      class: css(web.plotSvg),
                      'aria-hidden': 'true',
                    })
                    .children(
                      ticks.map((t, i) => {
                        const y = yOf(t);
                        return h.line.key(`g${i}`).attrs({
                          x1: '0',
                          x2: '100',
                          y1: String(y),
                          y2: String(y),
                          stroke: 'var(--line)',
                          'stroke-opacity': '0.7',
                          'stroke-width': '1',
                          'vector-effect': 'non-scaling-stroke',
                        });
                      }),
                      h.path.attrs({
                        d: stroke,
                        fill: 'none',
                        stroke: METRIC_BLUE,
                        'stroke-width': '1.75',
                        'vector-effect': 'non-scaling-stroke',
                      }),
                      pin === null
                        ? ''
                        : h.line.key('pin-level').attrs({
                            x1: '0',
                            x2: '100',
                            y1: String(pinY),
                            y2: String(pinY),
                            stroke: 'var(--fg)',
                            'stroke-opacity': '0.55',
                            'stroke-width': '1',
                            'stroke-dasharray': '4 4',
                            'vector-effect': 'non-scaling-stroke',
                          }),
                      pin === null || hoverIdx === null || hoverIdx === pin
                        ? ''
                        : h.line.key('pin-gap').attrs({
                            x1: String(hoverX),
                            x2: String(hoverX),
                            y1: String(hoverY),
                            y2: String(pinY),
                            stroke: 'var(--fg)',
                            'stroke-opacity': '0.6',
                            'stroke-width': '2',
                            'vector-effect': 'non-scaling-stroke',
                          }),
                      pin === null
                        ? ''
                        : h.circle.key('pin-mark').attrs({
                            cx: String(pinX),
                            cy: String(pinY),
                            r: '4',
                            fill: 'var(--fg)',
                            stroke: 'var(--surface)',
                            'stroke-width': '1.5',
                            'vector-effect': 'non-scaling-stroke',
                          }),
                      hoverIdx === null
                        ? h.circle.key('latest-dot').attrs({
                            cx: String(endX),
                            cy: String(endY),
                            r: '3.5',
                            fill: METRIC_BLUE,
                            'vector-effect': 'non-scaling-stroke',
                          })
                        : h.circle.key('hover-dot').attrs({
                            cx: String(hoverX),
                            cy: String(hoverY),
                            r: '4',
                            fill: METRIC_BLUE,
                            stroke: 'var(--surface)',
                            'stroke-width': '1.5',
                            'vector-effect': 'non-scaling-stroke',
                          }),
                    ),
                  hoverIdx === null
                    ? ''
                    : (() => {
                        let tipTransform = 'translate(-50%, 8px)';
                        if (hoverX < 25) {
                          tipTransform = 'translate(8px, 8px)';
                        } else if (hoverX > 75) {
                          tipTransform = 'translate(calc(-100% - 8px), 8px)';
                        }
                        let footText = 'Click to pin this week';
                        if (pin !== null) {
                          footText =
                            hoverIdx === pin
                              ? 'This is the pinned week'
                              : `${describeDiff(shownValue, pinValue ?? 0)} from the pinned week`;
                        }
                        return h.div
                          .key('tip')
                          .class(css(web.tipBox))
                          .style({
                            left: `${hoverX}%`,
                            transform: tipTransform,
                          })
                          .children(
                            h.p
                              .class(css(web.tipTitle))
                              .children(shownDate ? `Week of ${fmtMonthDay(shownDate)}` : ''),
                            h.div
                              .class(css(web.tipRow))
                              .children(
                                h.span
                                  .class(css(web.tipRowLead))
                                  .children(
                                    h.span
                                      .class(css(web.tipSwatch))
                                      .style({ background: METRIC_BLUE }),
                                    metric.label,
                                  ),
                                h.span.children(metric.format(shownValue)),
                              ),
                            pinValue === null
                              ? ''
                              : h.div
                                  .class(css(web.tipRow))
                                  .children(
                                    h.span
                                      .class(css(web.tipRowLead))
                                      .children(
                                        h.span
                                          .class(css(web.tipSwatch))
                                          .style({ background: 'var(--fg)' }),
                                        'Pinned',
                                      ),
                                    h.span.children(metric.format(pinValue)),
                                  ),
                            h.p.class(css(web.tipFoot)).children(footText),
                          );
                      })(),
                ),
              h.div
                .class(css(web.xAxis))
                .attr('aria-hidden', 'true')
                .children(
                  h.span.children(dates[0] ? fmtMonthDay(dates[0]) : ''),
                  h.span.children(dates[mid] ? fmtMonthDay(dates[mid]) : ''),
                  h.span.children(dates[last] ? fmtMonthDay(dates[last]) : ''),
                ),
            ),
          ),
          renderMetricExplorerAside(h, {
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
          }),
        ),
      );
  },
});

export function BlockMetricExplorer<M>(h: Html.H<M>, options: BlockMetricExplorerOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
