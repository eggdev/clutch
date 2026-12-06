import {
  KPIS,
  KPI_BLUE,
  KPI_RANGES,
  kpiAddDays,
  kpiEndDate,
  kpiFmtInt,
  kpiFmtMonthDay,
  kpiFmtPct,
  kpiFmtWeekdayMonthDay,
  kpiLinePath,
  kpiPctChange,
  kpiSplitByClinic,
  kpiWindowOf,
} from '@repo/design-system/ui/block-kpi-drilldown-data';
import type { KpiMetric } from '@repo/design-system/ui/block-kpi-drilldown-data';
import type { BlockKpiDrilldownOptions } from '@repo/design-system/ui/block-kpi-drilldown-options';
import {
  BlockKpiDrilldownMessage as Message,
  blockKpiDrilldownSpec,
  blockKpiDrilldownState,
} from '@repo/design-system/ui/block-kpi-drilldown-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockKpiDrilldownWeb as web } from '@repo/design-system/ui/web/internal/block-kpi-drilldown.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Switch } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowDown, ArrowUp, Maximize2, X } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

function deltaBadge(h: Html.H<typeof Message.Type>, pct: number, good: 'up' | 'down') {
  const up = pct >= 0;
  const favorable = (up && good === 'up') || (!up && good === 'down');
  return h.span
    .class(css(web.deltaBadge, blockChromeWeb.tabular, favorable ? web.deltaGood : web.deltaBad))
    .children(Icon(h, { icon: up ? ArrowUp : ArrowDown, size: 12 }), kpiFmtPct(Math.abs(pct)));
}

function tableRow(
  h: Html.H<typeof Message.Type>,
  name: string,
  now: number,
  was: number,
  k: KpiMetric,
  share: number | null,
  total: boolean,
  maxShare: number,
) {
  return h.tr
    .key(name)
    .class(css(web.trRow, total && web.trTotal))
    .children(
      h.th
        .attr('scope', 'row')
        .class(css(web.tdName, total && web.tdNameTotal))
        .children(name),
      h.td.class(css(web.tdNum, blockChromeWeb.tabular)).children(kpiFmtInt(now)),
      h.td.class(css(web.tdNumMuted, blockChromeWeb.tabular)).children(kpiFmtInt(was)),
      h.td.class(css(web.tdChange)).children(deltaBadge(h, kpiPctChange(now, was), k.good)),
      h.td.class(css(web.tdShare)).children(
        h.div.class(css(web.shareFlex)).children(
          h.div.class(css(web.shareTrack)).children(
            share === null
              ? null
              : h.div.class(css(web.shareBar)).style({
                  width: `${(share / maxShare) * 100}%`,
                  backgroundColor: KPI_BLUE,
                }),
          ),
          h.span
            .class(css(web.sharePct, blockChromeWeb.tabular))
            .children(`${((share ?? 1) * 100).toFixed(1)}%`),
        ),
      ),
    );
}

const Control = Html.component(blockKpiDrilldownSpec).make({
  ...blockKpiDrilldownState,
  view: (h, model) => {
    const range = KPI_RANGES.find((r) => r.value === model.range) ?? KPI_RANGES[1];
    const first = kpiAddDays(kpiEndDate, -(range.days - 1));
    const openKpi = model.open === null ? null : KPIS[model.open];

    const detailView = (k: KpiMetric) => {
      const w = kpiWindowOf(k, range.days);
      let peak = 0;
      for (let i = 1; i < w.current.length; i++) {
        if ((w.current[i] ?? 0) > (w.current[peak] ?? 0)) {
          peak = i;
        }
      }
      const peakDate = w.dates[peak] ?? kpiEndDate;
      const rows = kpiSplitByClinic(k, w.total, w.totalBefore);
      const maxShare = Math.max(...rows.map((r) => r.share));
      const allVals = model.before ? [...w.current, ...w.before] : w.current;
      const lo = Math.min(...allVals);
      const hi = Math.max(...allVals);
      const currentPath = kpiLinePath(w.current, lo, hi);
      const areaPath = `${currentPath} L 100 100 L 0 100 Z`;
      const beforePath = model.before ? kpiLinePath(w.before, lo, hi) : '';

      return h.div
        .key('detail')
        .class(css(web.detailWrap))
        .on('keydown', ({ key }) => {
          let msg: typeof Message.Type | undefined;
          if (key === 'Escape') {
            msg = Message.Closed();
          }
          return msg;
        })
        .children(
          h.div.class(css(web.detailHead)).children(
            h.div.children(
              h.p.class(css(web.detailLabel)).children(k.label),
              h.p
                .class(css(web.detailVal, blockChromeWeb.tabular))
                .children(RollingNumber(h, { key: 'kpi-detail-value', text: kpiFmtInt(w.total) })),
              h.p
                .class(css(web.detailDelta))
                .children(deltaBadge(h, w.pct, k.good), `vs ${kpiFmtInt(w.totalBefore)} before`),
            ),
            Button(h, {
              variant: 'outline',
              onPress: Message.Closed(),
              className: css(web.closeBtn),
            })
              .attr('autofocus', '')
              .children(Icon(h, { icon: X, size: 14 }), 'Close'),
          ),
          h.p
            .class(css(web.peakText))
            .attr('aria-live', 'polite')
            .children(`${k.label} peaked on ${kpiFmtWeekdayMonthDay(peakDate)}.`),
          h.div.class(css(web.chartBox)).children(
            ...[0, 1, 2, 3].map((idx) =>
              h.div
                .key(`grid-${idx}`)
                .class(css(web.gridLine))
                .style({ top: `${(idx / 3) * 100}%` }),
            ),
            h.svg
              .attrs({
                viewBox: '0 0 100 100',
                preserveAspectRatio: 'none',
                role: 'img',
                'aria-label': `${k.label} over the last ${range.days} days`,
                class: css(web.chartSvg),
              })
              .children(
                beforePath
                  ? h.path.key('before').attrs({
                      d: beforePath,
                      fill: 'none',
                      stroke: 'var(--fg-muted)',
                      'stroke-width': '1.25',
                      'stroke-dasharray': '3 3',
                      'vector-effect': 'non-scaling-stroke',
                    })
                  : null,
                h.path.key('area').attrs({
                  d: areaPath,
                  fill: KPI_BLUE,
                  'fill-opacity': '0.12',
                  stroke: 'none',
                }),
                h.path.key('current').attrs({
                  d: currentPath,
                  fill: 'none',
                  stroke: KPI_BLUE,
                  'stroke-width': '2',
                  'stroke-linejoin': 'round',
                  'vector-effect': 'non-scaling-stroke',
                }),
              ),
          ),
          h.div
            .class(css(web.tableSection))
            .children(
              h.h3.class(css(web.tableTitle)).children(`${k.label} by clinic`),
              h.table
                .class(css(web.table))
                .children(
                  h.thead.children(
                    h.tr.children(
                      h.th.class(css(web.thHead)).attr('scope', 'col').children('Clinic'),
                      h.th
                        .class(css(web.thHead, web.thHeadRight))
                        .attr('scope', 'col')
                        .children('This period'),
                      h.th
                        .class(css(web.thHead, web.thHeadRight))
                        .attr('scope', 'col')
                        .children('Period before'),
                      h.th
                        .class(css(web.thHead, web.thHeadChange))
                        .attr('scope', 'col')
                        .children('Change'),
                      h.th
                        .class(css(web.thHead, web.thHeadShare))
                        .attr('scope', 'col')
                        .children('Share of total'),
                    ),
                  ),
                  h.tbody.children(
                    ...rows.map((r) =>
                      tableRow(h, r.name, r.now, r.was, k, r.share, false, maxShare),
                    ),
                    tableRow(h, 'All clinics', w.total, w.totalBefore, k, null, true, maxShare),
                  ),
                ),
            ),
        );
    };

    return h.section
      .class(css(blockChrome.card))
      .attr('aria-labelledby', 'kpi-drilldown-title')
      .children(
        h.header.class(css(blockChrome.header)).children(
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2
                .attr('id', 'kpi-drilldown-title')
                .class(css(blockChrome.title))
                .children('Clinic activity'),
              h.p
                .class(css(blockChrome.subtitle))
                .children(
                  `${kpiFmtMonthDay(first)} to ${kpiFmtMonthDay(kpiEndDate)}, five clinics`,
                ),
            ),
          h.div.class(css(web.headerControls)).children(
            h.label.class(css(web.switchLabel)).children(
              'Show period before',
              Switch(h, {
                key: 'kpi-drilldown-before',
                checked: model.before,
                onCheckedChange: (on) => Message.ToggledBefore({ on }),
                attrs: { 'aria-label': 'Show period before' },
              }),
            ),
            h.div
              .class(css(blockChrome.picker))
              .attr('role', 'group')
              .attr('aria-label', 'Range')
              .children(
                KPI_RANGES.map((opt) =>
                  h.button
                    .key(opt.value)
                    .attr('type', 'button')
                    .attr('aria-pressed', model.range === opt.value ? 'true' : 'false')
                    .class(
                      css(
                        blockChrome.pickerItem,
                        blockChromeWeb.buttonReset,
                        blockChromeWeb.interactive,
                        model.range === opt.value && blockChrome.pickerItemOn,
                      ),
                    )
                    .on('click', Message.PickedRange({ range: opt.value }))
                    .children(opt.label),
                ),
              ),
          ),
        ),
        openKpi === undefined || openKpi === null || model.open === null
          ? h.div
              .key('tiles')
              .class(css(web.tilesGrid))
              .children(
                ...KPIS.map((k, i) => {
                  const w = kpiWindowOf(k, range.days);
                  const lo = Math.min(...w.current);
                  const hi = Math.max(...w.current);
                  const span = Math.max(hi - lo, 1);
                  const sparkPath = kpiLinePath(w.current, lo - span * 0.25, hi + span * 0.25);
                  return h.button
                    .key(k.id)
                    .attr('type', 'button')
                    .class(
                      css(
                        web.tileBtn,
                        blockChromeWeb.buttonReset,
                        blockChromeWeb.interactive,
                        blockChromeWeb.hoverFill,
                        i % 2 === 0 && web.tileBorderR,
                        i < 2 && web.tileBorderB,
                      ),
                    )
                    .on('click', Message.Opened({ index: i }))
                    .children(
                      h.span
                        .key('top')
                        .class(css(web.tileTop))
                        .children(k.label, Icon(h, { icon: Maximize2, size: 14 })),
                      h.span
                        .key('value')
                        .class(css(web.tileVal, blockChromeWeb.tabular))
                        .children(
                          RollingNumber(h, { key: `${k.id}-value`, text: kpiFmtInt(w.total) }),
                        ),
                      h.span
                        .key('delta')
                        .class(css(web.tileDelta))
                        .children(deltaBadge(h, w.pct, k.good), 'vs before'),
                      h.span
                        .key('spark')
                        .class(css(web.sparkWrap))
                        .attr('aria-hidden', 'true')
                        .children(
                          h.svg
                            .attrs({
                              viewBox: '0 0 100 100',
                              preserveAspectRatio: 'none',
                              class: css(web.sparkSvg),
                            })
                            .children(
                              h.path.attrs({
                                d: sparkPath,
                                fill: 'none',
                                stroke: 'var(--fg-muted)',
                                'stroke-width': '1.25',
                                'vector-effect': 'non-scaling-stroke',
                              }),
                            ),
                        ),
                      h.span
                        .key('hint')
                        .class(css(blockChromeWeb.srOnly))
                        .children('Open the detail view'),
                    );
                }),
              )
          : detailView(openKpi),
      );
  },
});

export function BlockKpiDrilldown<M>(h: Html.H<M>, options: BlockKpiDrilldownOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
