import {
  BLUE,
  CORAL,
  GREEN,
  MINUS,
  MONTHS,
  RANGES,
  SERIES_INFO,
  buildExplorerGeometry,
  fmtMonthYear,
  fmtPct,
  fmtSignedUsd,
  fmtUsd,
  monthDate,
  pctChange,
  stripGeometry,
} from '@repo/design-system/ui/block-revenue-explorer-data';
import type { BlockRevenueExplorerOptions } from '@repo/design-system/ui/block-revenue-explorer-options';
import {
  BlockRevenueExplorerMessage as Message,
  blockRevenueExplorerSpec,
  blockRevenueExplorerState,
  blockRevenueExplorerView,
} from '@repo/design-system/ui/block-revenue-explorer-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { BlockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import {
  BrushDrag,
  brushHandle,
  brushKeydown,
  deltaBadge,
  statCell,
} from '@repo/design-system/ui/web/internal/block-revenue-explorer-parts';
import { blockRevenueExplorerWeb as web } from '@repo/design-system/ui/web/internal/block-revenue-explorer.stylex';
import { Switch } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const PLOT_W = 640;
const PLOT_H = 240;

const pct = (i: number) => `${(i / (MONTHS - 1)) * 100}%`;
const tickLabel = (n: number) => (n === 0 ? '$0' : `${n < 0 ? MINUS : ''}$${Math.abs(n) / 1000}K`);

const Control = Html.component(blockRevenueExplorerSpec).make({
  ...blockRevenueExplorerState,
  view: (h, model) => {
    const { start, end } = model;
    const { stats, shown, activeRange, firstMonth, lastMonth, top, bottom, rows, ticks } =
      blockRevenueExplorerView(model);
    const geom = buildExplorerGeometry(
      rows,
      shown('new'),
      shown('upgrades'),
      bottom,
      top,
      PLOT_W,
      PLOT_H,
    );
    const { stripLine, stripFill } = stripGeometry();
    const lastIdx = rows.length - 1;
    const midIdx = Math.floor(lastIdx / 2);
    const activeRow = model.hoverIndex >= 0 ? rows[model.hoverIndex] : undefined;

    return h.section
      .class(css(blockChrome.card), h.props.className)
      .attr('aria-labelledby', 'revenue-explorer-title')
      .children(
        h.div.class(css(blockChrome.header)).children(
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2
                .attr('id', 'revenue-explorer-title')
                .class(css(blockChrome.title))
                .children('Recurring revenue'),
              h.p
                .class(css(blockChrome.subtitle))
                .children(
                  `${fmtMonthYear(firstMonth)} to ${fmtMonthYear(lastMonth)}, ${stats.len} months`,
                ),
            ),
          BlockRangePicker(h, {
            key: 'revenue-explorer-range',
            label: 'Range',
            options: [
              ...RANGES.map((m) => ({ value: String(m), label: `${m}M` })),
              ...(activeRange === 'custom' ? [{ value: 'custom', label: 'Custom' }] : []),
            ],
            value: activeRange,
            onChange: (value) =>
              value === 'custom'
                ? Message.Ignored()
                : Message.PickedRange({ months: Number(value) }),
          }),
        ),
        h.div
          .class(css(web.statsGrid))
          .children(
            statCell(
              h,
              'latest',
              'Latest month',
              fmtUsd(stats.end),
              deltaBadge(h, pctChange(stats.end, stats.start), 'up'),
              `since ${fmtMonthYear(firstMonth)}`,
            ),
            statCell(
              h,
              'added',
              'Added per month',
              fmtSignedUsd(stats.perMonth),
              stats.prior === null
                ? h.span.key('none').children('No earlier months')
                : deltaBadge(h, pctChange(stats.perMonth, stats.prior.perMonth), 'up'),
              stats.prior === null ? '' : 'on the period before',
            ),
            statCell(
              h,
              'lost',
              'Lost per month',
              fmtPct(stats.churn, 1),
              stats.prior === null
                ? h.span.key('none').children('No earlier months')
                : deltaBadge(h, pctChange(stats.churn, stats.prior.churn), 'down'),
              stats.prior === null ? '' : 'on the period before',
              true,
            ),
          ),
        h.div.class(css(web.body)).children(
          h.div.class(css(web.controlsRow)).children(
            h.div
              .attr('role', 'group')
              .attr('aria-label', 'Series')
              .class(css(web.seriesGroup))
              .children(
                SERIES_INFO.map((s) =>
                  h.button
                    .key(s.id)
                    .attr('type', 'button')
                    .attr('aria-pressed', shown(s.id) ? 'true' : 'false')
                    .class(css(web.seriesPill, !shown(s.id) && web.seriesPillHidden))
                    .on('click', Message.ToggledSeries({ id: s.id }))
                    .children(
                      h.span
                        .key('dot')
                        .attr('aria-hidden', 'true')
                        .class(css(web.seriesDot))
                        .style({
                          backgroundColor: shown(s.id) ? s.color : 'transparent',
                          borderColor: s.color,
                        }),
                      s.label,
                    ),
                ),
              ),
            h.label.class(css(web.earlierLabel)).children(
              'Show earlier months',
              Switch(h, {
                key: 'revenue-explorer-earlier',
                checked: model.earlier,
                onCheckedChange: (on) => Message.ToggledEarlier({ on }),
                attrs: { 'aria-label': 'Show earlier months' },
              }),
            ),
          ),
          h.p
            .class(css(web.summaryLine))
            .attr('aria-live', 'polite')
            .children(
              `Revenue ${stats.end >= stats.start ? 'grew' : 'fell'} from ${fmtUsd(stats.start)} to ${fmtUsd(stats.end)}.`,
            ),
          h.p
            .class(css(blockChromeWeb.srOnly))
            .children(
              `Over ${stats.len} months, new accounts added ${fmtUsd(stats.sumAdded)}, upgrades added ${fmtUsd(stats.sumUpgrades)}, and ${fmtUsd(stats.sumLost)} was lost.`,
            ),
          h.div.class(css(web.chartArea)).children(
            h.div
              .class(css(web.plotWrap))
              .on('pointerleave', Message.Hovered({ index: -1 }))
              .children(
                ticks.map((t) =>
                  h.span
                    .key(`yl-${t}`)
                    .class(css(web.yLabel, blockChromeWeb.tabular))
                    .style({ top: `${(geom.yAt(t) / PLOT_H) * 100}%` })
                    .children(tickLabel(t)),
                ),
                h.svg
                  .attrs({
                    viewBox: `0 0 ${PLOT_W} ${PLOT_H}`,
                    preserveAspectRatio: 'none',
                    'aria-label': `Monthly revenue flows, ${fmtMonthYear(firstMonth)} to ${fmtMonthYear(lastMonth)}.`,
                    class: css(web.plotSvg),
                  })
                  .children(
                    ticks.map((t) =>
                      h.line.key(`g-${t}`).attrs({
                        x1: '0',
                        x2: String(PLOT_W),
                        y1: String(geom.yAt(t)),
                        y2: String(geom.yAt(t)),
                        stroke: 'var(--line)',
                        'stroke-opacity': '0.7',
                        'stroke-width': '1',
                      }),
                    ),
                    shown('new')
                      ? h.path
                          .key('new-fill')
                          .attrs({ d: geom.newFill, fill: BLUE, 'fill-opacity': '0.58' })
                      : null,
                    shown('new')
                      ? h.path.key('new-edge').attrs({
                          d: geom.newEdge,
                          fill: 'none',
                          stroke: BLUE,
                          'stroke-width': '1',
                        })
                      : null,
                    shown('upgrades')
                      ? h.path
                          .key('up-fill')
                          .attrs({ d: geom.upgradesFill, fill: GREEN, 'fill-opacity': '0.5' })
                      : null,
                    shown('upgrades')
                      ? h.path.key('up-edge').attrs({
                          d: geom.upgradesEdge,
                          fill: 'none',
                          stroke: GREEN,
                          'stroke-width': '1',
                        })
                      : null,
                    shown('lost')
                      ? h.path
                          .key('lost-fill')
                          .attrs({ d: geom.lostFill, fill: CORAL, 'fill-opacity': '0.55' })
                      : null,
                    shown('lost')
                      ? h.path.key('lost-edge').attrs({
                          d: geom.lostEdge,
                          fill: 'none',
                          stroke: CORAL,
                          'stroke-width': '1',
                        })
                      : null,
                    model.earlier && geom.prevLine !== null
                      ? h.path.key('prev-net').attrs({
                          d: geom.prevLine,
                          fill: 'none',
                          stroke: 'var(--fg-muted)',
                          'stroke-width': '1.25',
                          'stroke-dasharray': '3 3',
                        })
                      : null,
                    model.earlier
                      ? h.path.key('now-net').attrs({
                          d: geom.netLine,
                          fill: 'none',
                          stroke: 'var(--fg)',
                          'stroke-width': '1.75',
                        })
                      : null,
                    rows.map((_, i) =>
                      h.rect
                        .key(`hit-${i}`)
                        .attrs({
                          x: String((i / rows.length) * PLOT_W),
                          y: '0',
                          width: String(PLOT_W / rows.length),
                          height: String(PLOT_H),
                          fill: 'transparent',
                        })
                        .on('pointerenter', Message.Hovered({ index: i })),
                    ),
                  ),
                activeRow === undefined
                  ? null
                  : h.div
                      .class(css(web.tooltipBox))
                      .children(
                        h.div.children(fmtMonthYear(activeRow.date)),
                        h.div.children(`Net ${fmtSignedUsd(activeRow.net)}`),
                      ),
              ),
            h.div
              .class(css(web.xLabels))
              .children(
                [rows[0], rows[midIdx], rows[lastIdx]].map((row, idx) =>
                  row === undefined
                    ? null
                    : h.span.key(`xl-${idx}`).children(fmtMonthYear(row.date)),
                ),
              ),
          ),
          h.div
            .key('strip')
            .class(css(web.stripWrap))
            .children(
              h.div
                .class(css(web.stripTrack))
                .onMount(BrushDrag({ start, end }))
                .children(
                  h.svg
                    .attrs({
                      viewBox: '0 0 100 100',
                      preserveAspectRatio: 'none',
                      'aria-hidden': 'true',
                      class: css(web.stripSvg),
                    })
                    .children(
                      h.path
                        .key('fill')
                        .attrs({ d: stripFill, fill: BLUE, 'fill-opacity': '0.14' }),
                      h.path.key('line').attrs({
                        d: stripLine,
                        fill: 'none',
                        stroke: BLUE,
                        'stroke-width': '1.25',
                        'vector-effect': 'non-scaling-stroke',
                      }),
                    ),
                  h.div
                    .key('window')
                    .attrs({
                      'data-part': 'body',
                      role: 'slider',
                      tabindex: '0',
                      'aria-label': 'Months shown',
                      'aria-valuemin': '0',
                      'aria-valuemax': String(MONTHS - 1),
                      'aria-valuenow': String(start),
                      'aria-valuetext': `${fmtMonthYear(firstMonth)} to ${fmtMonthYear(lastMonth)}`,
                    })
                    .class(css(web.stripWindow))
                    .style({ left: pct(start), width: `${((end - start) / (MONTHS - 1)) * 100}%` })
                    .on(
                      'keydown',
                      ({ key, shift }: { readonly key: string; readonly shift: boolean }) =>
                        brushKeydown('body', key, shift),
                      { preventDefault: true },
                    ),
                  brushHandle(h, 'start', start, (k, s) => brushKeydown('start', k, s)),
                  brushHandle(h, 'end', end, (k, s) => brushKeydown('end', k, s)),
                ),
              h.div
                .class(css(web.stripLabels))
                .attr('aria-hidden', 'true')
                .children(
                  h.span.key('a').children(fmtMonthYear(monthDate(0))),
                  h.span.key('b').children(fmtMonthYear(monthDate(MONTHS - 1))),
                ),
            ),
        ),
      );
  },
});

export function BlockRevenueExplorer<M>(h: Html.H<M>, options: BlockRevenueExplorerOptions = {}) {
  const props = options.className === undefined ? {} : { className: options.className };
  return Control(h, { key: options.key, props });
}
