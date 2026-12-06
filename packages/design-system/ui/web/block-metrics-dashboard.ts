import {
  DASHBOARD_CHANNELS,
  DASHBOARD_CLINICS,
  DASHBOARD_METRICS,
  DASHBOARD_RANGES,
  DASHBOARD_TODAY,
  csvHref,
  fmtInt,
  fmtMonthDay,
  fmtPct,
  fmtWeekdayMonthDay,
  formatMetricTotal,
  windowOf,
} from '@repo/design-system/ui/block-metrics-dashboard-data';
import type { BlockMetricsDashboardOptions } from '@repo/design-system/ui/block-metrics-dashboard-options';
import {
  BlockMetricsDashboardMessage as Message,
  blockMetricsDashboardSpec,
  blockMetricsDashboardState,
  blockMetricsDashboardView,
} from '@repo/design-system/ui/block-metrics-dashboard-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { BlockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import {
  renderDashboardSparkline,
  renderDashboardTrendChart,
} from '@repo/design-system/ui/web/internal/block-metrics-dashboard-chart';
import { blockMetricsDashboardWeb as web } from '@repo/design-system/ui/web/internal/block-metrics-dashboard.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Switch } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowDown, ArrowUp, Download } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockMetricsDashboardSpec).make({
  ...blockMetricsDashboardState,
  view: (h, model) => {
    const {
      range,
      metric,
      w,
      bookings,
      first,
      peakDate,
      domainLow,
      domainHigh,
      ticks,
      money,
      chartAt,
      activeCurrent,
      activeText,
    } = blockMetricsDashboardView(model);

    const deltaBadge = (pct: number, goodDir: 'up' | 'down') => {
      const up = pct >= 0;
      const isGood = goodDir === (up ? 'up' : 'down');
      return h.span
        .class(css(web.deltaRow, blockChromeWeb.tabular, isGood ? web.deltaGood : web.deltaBad))
        .children(
          Icon(h, { icon: up ? ArrowUp : ArrowDown, size: 12 }),
          h.span.class(css(blockChromeWeb.srOnly)).children(up ? 'Up' : 'Down'),
          fmtPct(Math.abs(pct), 1),
        );
    };

    const splitList = (
      title: string,
      items: ReadonlyArray<{ readonly name: string; readonly share: number }>,
      total: number,
    ) =>
      h.section
        .key(title)
        .attr('aria-label', title)
        .children(
          h.h3.class(css(web.splitTitle)).children(title),
          h.ul.class(css(web.splitList)).children(
            items.map((item) =>
              h.li
                .key(item.name)
                .class(css(web.splitRow))
                .children(
                  h.span.class(css(web.splitName)).children(item.name),
                  h.span
                    .class(css(web.splitCount, blockChromeWeb.tabular))
                    .children(
                      h.span.class(css(blockChromeWeb.srOnly)).children('Bookings: '),
                      fmtInt(total * item.share),
                    ),
                ),
            ),
          ),
        );

    return h.section
      .attr('aria-labelledby', 'metrics-dashboard-title')
      .class(css(blockChrome.card), h.props.className)
      .children(
        h.header.class(css(web.header)).children(
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2
                .attr('id', 'metrics-dashboard-title')
                .class(css(blockChrome.title))
                .children('Fernhill clinics'),
              h.p
                .class(css(blockChrome.subtitle))
                .children(`${fmtMonthDay(first)} to ${fmtMonthDay(DASHBOARD_TODAY)}`),
            ),
          h.div.class(css(web.headerActions)).children(
            BlockRangePicker(h, {
              key: 'metrics-dashboard-range',
              label: 'Range',
              options: DASHBOARD_RANGES.map((r) => ({ value: r.value, label: r.label })),
              value: model.range,
              onChange: (r) => Message.PickedRange({ range: r }),
            }),
            h.a
              .attrs({
                href: csvHref(w),
                download: `fernhill-${metric.id}.csv`,
              })
              .class(
                css(
                  blockChrome.button,
                  blockChrome.h9,
                  blockChrome.outline,
                  blockChromeWeb.interactive,
                  blockChromeWeb.hoverFill,
                  web.downloadLink,
                ),
              )
              .children(Icon(h, { icon: Download, size: 14 }), 'Download data'),
          ),
        ),
        h.div.class(css(web.midGrid)).children(
          h.div
            .attrs({ role: 'group', 'aria-label': 'Figure' })
            .class(css(web.tilesCol))
            .children(
              DASHBOARD_METRICS.map((m, i) => {
                const win = windowOf(m, range.days);
                const on = i === model.metric;
                return h.button
                  .key(m.id)
                  .attrs({ type: 'button', 'aria-pressed': on ? 'true' : 'false' })
                  .class(
                    css(
                      web.tileBtn,
                      i === DASHBOARD_METRICS.length - 1 && web.tileBtnLast,
                      on && web.tileBtnOn,
                      blockChromeWeb.interactive,
                      blockChromeWeb.buttonReset,
                    ),
                  )
                  .on('click', Message.PickedMetric({ index: i }))
                  .children(
                    on
                      ? h.span.key('mark').attr('aria-hidden', 'true').class(css(web.tileMark))
                      : undefined,
                    h.span
                      .key('text')
                      .class(css(web.tileText))
                      .children(
                        h.span.class(css(web.tileLabel)).children(m.label),
                        h.span.class(css(web.tileValueRow)).children(
                          RollingNumber(h, {
                            key: `${m.id}-value`,
                            text: formatMetricTotal(m, win.total),
                          }),
                          m.unit === '' ? undefined : h.span.children(m.unit),
                        ),
                        deltaBadge(win.pct, m.good),
                      ),
                    h.span
                      .key('spark')
                      .attr('aria-hidden', 'true')
                      .class(css(web.sparkWrap))
                      .children(renderDashboardSparkline(h, win.current, on)),
                  );
              }),
            ),
          h.div.class(css(web.chartPane)).children(
            h.div.class(css(web.chartTop)).children(
              h.h3.class(css(web.chartTitle)).children(`${metric.noun} by day`),
              h.label.class(css(web.compareLabel)).children(
                `Compare with the ${range.days} days before`,
                Switch(h, {
                  key: 'metrics-dashboard-compare',
                  checked: model.compare,
                  onCheckedChange: (on) => Message.ToggledCompare({ on }),
                  attrs: { 'aria-label': `Compare with the ${range.days} days before` },
                }),
              ),
            ),
            h.p
              .attr('aria-live', 'polite')
              .class(css(web.peakLine))
              .children(`${metric.noun} peaked on ${fmtWeekdayMonthDay(peakDate)}.`),
            renderDashboardTrendChart(h, {
              metric,
              w,
              compare: model.compare,
              domainLow,
              domainHigh,
              ticks,
              money,
              chartAt,
              activeCurrent,
              activeText,
            }),
          ),
        ),
        h.div
          .class(css(web.splitsGrid))
          .children(
            splitList('Busiest clinics', DASHBOARD_CLINICS, bookings.total),
            splitList('How patients booked', DASHBOARD_CHANNELS, bookings.total),
          ),
      );
  },
});

/**
 * Metrics dashboard: pick a range and a figure, read its trend against the
 * period before, and see where it came from.
 */
export function BlockMetricsDashboard<M>(h: Html.H<M>, options: BlockMetricsDashboardOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
