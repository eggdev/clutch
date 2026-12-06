import { Pan, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  BLUE,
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
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { BlockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import {
  nativeDeltaBadge,
  nativeExplorerPlot,
  nativeStatCard,
} from '@repo/design-system/ui/native/internal/block-revenue-explorer-parts';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { Switch } from '@repo/design-system/ui/native/switch';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const PLOT_W = 300;
const PLOT_H = 180;
const STRIP_W = 300;
const STRIP_H = 48;

const tickLabel = (n: number) => (n === 0 ? '$0' : `${n < 0 ? MINUS : ''}$${Math.abs(n) / 1000}K`);

const Control = Native.component({ ...blockRevenueExplorerSpec, reads: nativeThemeReads }).make({
  ...blockRevenueExplorerState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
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
    const blue = nativeColor(BLUE);

    return h.view
      .prop('accessible', false)
      .prop('accessibilityLabel', 'Recurring revenue')
      .style(chrome.card.view)
      .children(
        h.view.style(chrome.header.view).children(
          h.view
            .style(chrome.headerLead.view)
            .children(
              h.text.style(chrome.title.text).children('Recurring revenue'),
              h.text
                .style(chrome.subtitle.text)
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
        nativeStatCard(
          h,
          'latest',
          'Latest month',
          fmtUsd(stats.end),
          nativeDeltaBadge(h, pctChange(stats.end, stats.start), 'up'),
          `since ${fmtMonthYear(firstMonth)}`,
        ),
        nativeStatCard(
          h,
          'added',
          'Added per month',
          fmtSignedUsd(stats.perMonth),
          stats.prior === null
            ? h.text.style({ fontSize: 12, color: theme.fgMuted }).children('No earlier months')
            : nativeDeltaBadge(h, pctChange(stats.perMonth, stats.prior.perMonth), 'up'),
          stats.prior === null ? '' : 'on the period before',
        ),
        nativeStatCard(
          h,
          'lost',
          'Lost per month',
          fmtPct(stats.churn, 1),
          stats.prior === null
            ? h.text.style({ fontSize: 12, color: theme.fgMuted }).children('No earlier months')
            : nativeDeltaBadge(h, pctChange(stats.churn, stats.prior.churn), 'down'),
          stats.prior === null ? '' : 'on the period before',
        ),
        h.view
          .style({ padding: nativeMetrics.spacing * 5, gap: nativeMetrics.spacing * 3 })
          .children(
            h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
              SERIES_INFO.map((s) => {
                const on = shown(s.id);
                const c = nativeColor(s.color);
                return Pressable(h, { onPress: Message.ToggledSeries({ id: s.id }) })
                  .key(s.id)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', s.label)
                  .prop('accessibilityState', { selected: on })
                  .style({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    height: 36,
                    paddingHorizontal: 14,
                    borderRadius: 9999,
                    borderWidth: 1,
                    borderColor: theme.line,
                  })
                  .children(
                    h.view.style({
                      width: 8,
                      height: 8,
                      borderRadius: 9999,
                      borderWidth: 1,
                      borderColor: c,
                      backgroundColor: on ? c : 'transparent',
                    }),
                    h.text
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: 13,
                        color: on ? theme.fg : theme.fgMuted,
                      })
                      .children(s.label),
                  );
              }),
            ),
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              })
              .children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 14,
                    color: theme.fgMuted,
                  })
                  .children('Show earlier months'),
                Switch(h, {
                  key: 'revenue-explorer-earlier',
                  checked: model.earlier,
                  onCheckedChange: (on) => Message.ToggledEarlier({ on }),
                  attrs: { 'aria-label': 'Show earlier months' },
                }),
              ),
            h.text
              .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 14, color: theme.fgMuted })
              .children(
                `Revenue ${stats.end >= stats.start ? 'grew' : 'fell'} from ${fmtUsd(stats.start)} to ${fmtUsd(stats.end)}.`,
              ),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
              h.view.style({ justifyContent: 'space-between', height: PLOT_H }).children(
                ticks.toReversed().map((t) =>
                  h.text
                    .key(`yl-${t}`)
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: 11,
                      color: theme.fgMuted,
                    })
                    .children(tickLabel(t)),
                ),
              ),
              nativeExplorerPlot(h, {
                width: PLOT_W,
                height: PLOT_H,
                ticks,
                geom,
                showNew: shown('new'),
                showUpgrades: shown('upgrades'),
                showLost: shown('lost'),
                earlier: model.earlier,
              }),
            ),
            h.view.style({ flexDirection: 'row', justifyContent: 'space-between' }).children(
              [rows[0], rows[midIdx], rows[lastIdx]].map((row, idx) =>
                row === undefined
                  ? null
                  : h.text
                      .key(`xl-${idx}`)
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: 12,
                        color: theme.fgMuted,
                      })
                      .children(fmtMonthYear(row.date)),
              ),
            ),
            Pan(h, {
              onMove: (g) => {
                const step = Math.round(g.dx / 12);
                return step === 0 ? undefined : Message.Nudged({ part: 'body', delta: step });
              },
            })
              .key('strip-pan')
              .style({ position: 'relative', width: STRIP_W, height: STRIP_H, alignSelf: 'center' })
              .children(
                chartSurface
                  .style({ width: STRIP_W, height: STRIP_H })
                  .prop('vbWidth', 100)
                  .prop('vbHeight', 100)
                  .prop('bbWidth', STRIP_W)
                  .prop('bbHeight', STRIP_H)
                  .children(
                    chartPath
                      .key('s-fill')
                      .prop('d', stripFill)
                      .prop('fill', blue)
                      .prop('fillOpacity', 0.14),
                    chartPath
                      .key('s-line')
                      .prop('d', stripLine)
                      .prop('fill', 'none')
                      .prop('stroke', blue)
                      .prop('strokeWidth', 1.25),
                  ),
                h.view.style({
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: (start / (MONTHS - 1)) * STRIP_W,
                  width: Math.max(12, ((end - start) / (MONTHS - 1)) * STRIP_W),
                  borderRadius: 6,
                  borderWidth: 1,
                  borderColor: theme.fgMuted,
                  backgroundColor: theme.press,
                  opacity: 0.45,
                }),
              ),
            h.view.style({ flexDirection: 'row', justifyContent: 'space-between' }).children(
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 12,
                  color: theme.fgMuted,
                })
                .children(fmtMonthYear(monthDate(0))),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 12,
                  color: theme.fgMuted,
                })
                .children(fmtMonthYear(monthDate(MONTHS - 1))),
            ),
          ),
      );
  },
});

export function BlockRevenueExplorer<M>(h: ThemedH<M>, options: BlockRevenueExplorerOptions = {}) {
  const props = options.className === undefined ? {} : { className: options.className };
  return Control(h, { key: options.key, props });
}
