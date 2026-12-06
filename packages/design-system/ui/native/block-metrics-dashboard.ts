import { Pan, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  DASHBOARD_CHANNELS,
  DASHBOARD_CLINICS,
  DASHBOARD_METRICS,
  DASHBOARD_RANGES,
  DASHBOARD_TODAY,
  clamp,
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
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { BlockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { Icon } from '@repo/design-system/ui/native/icon';
import {
  dashboardSparklineSvg,
  dashboardTrendSvg,
} from '@repo/design-system/ui/native/internal/block-metrics-dashboard-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { Switch } from '@repo/design-system/ui/native/switch';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowDown, ArrowUp } from 'lucide';

const Control = Native.component({ ...blockMetricsDashboardSpec, reads: nativeThemeReads }).make({
  ...blockMetricsDashboardState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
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
      activeText,
    } = blockMetricsDashboardView(model);

    const bodyText = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fg,
    };
    const mutedText = { ...bodyText, color: theme.fgMuted };
    const smallMuted = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const indexAtX = (x: number) =>
      clamp(
        Math.round((x / Math.max(1, model.chartWidth)) * Math.max(1, w.current.length - 1)),
        0,
        w.current.length - 1,
      );

    const firstDate = w.dates[0];
    const midDate = w.dates[Math.floor((w.dates.length - 1) / 2)];
    const lastDate = w.dates.at(-1);

    const splitSection = (
      title: string,
      items: ReadonlyArray<{ readonly name: string; readonly share: number }>,
      total: number,
    ) =>
      h.view
        .key(title)
        .prop('accessibilityLabel', title)
        .style({ gap: 8 })
        .children(
          h.text.style({ ...bodyText, fontWeight: '600' }).children(title),
          ...items.map((item) =>
            h.view
              .key(item.name)
              .style({
                height: 36,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 8,
              })
              .children(
                h.text.style(bodyText).children(item.name),
                h.text
                  .style({ ...mutedText, fontVariant: ['tabular-nums'] })
                  .children(fmtInt(total * item.share)),
              ),
          ),
        );

    return h.view
      .key('metrics-dashboard')
      .prop('accessibilityLabel', 'Fernhill clinics metrics dashboard')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            paddingHorizontal: 20,
            paddingVertical: 16,
            gap: 12,
            borderBottomWidth: 1,
            borderColor: theme.line,
          })
          .children(
            h.view
              .style({ gap: 2 })
              .children(
                h.text
                  .prop('accessibilityRole', 'header')
                  .style(chrome.title.text)
                  .children('Fernhill clinics'),
                h.text
                  .style(chrome.subtitle.text)
                  .children(`${fmtMonthDay(first)} to ${fmtMonthDay(DASHBOARD_TODAY)}`),
              ),
            BlockRangePicker(h, {
              key: 'metrics-dashboard-range',
              label: 'Range',
              options: DASHBOARD_RANGES.map((r) => ({ value: r.value, label: r.label })),
              value: model.range,
              onChange: (r) => Message.PickedRange({ range: r }),
            }),
          ),
        h.view.style({ borderBottomWidth: 1, borderColor: theme.line }).children(
          DASHBOARD_METRICS.map((m, i) => {
            const win = windowOf(m, range.days);
            const on = i === model.metric;
            const up = win.pct >= 0;
            const isGood = m.good === (up ? 'up' : 'down');
            const deltaColor = isGood ? '#4ade80' : '#fb923c';
            return Pressable(h, {
              onPress: Message.PickedMetric({ index: i }),
              props: { pressedStyle: { opacity: 0.85 } },
            })
              .key(m.id)
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop(
                'accessibilityLabel',
                `${m.label}: ${formatMetricTotal(m, win.total)}${m.unit === '' ? '' : ` ${m.unit}`}`,
              )
              .prop('accessibilityState', { selected: on })
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 20,
                paddingVertical: 14,
                backgroundColor: on ? theme.panelTint : 'transparent',
                borderLeftWidth: on ? 2 : 0,
                borderLeftColor: theme.accent,
                borderBottomWidth: i < DASHBOARD_METRICS.length - 1 ? 1 : 0,
                borderBottomColor: theme.line,
              })
              .children(
                h.view.style({ gap: 2 }).children(
                  h.text.style(mutedText).children(m.label),
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: 22,
                      lineHeight: 28,
                      fontWeight: '600',
                      color: theme.fg,
                    })
                    .children(
                      RollingNumber(h, {
                        key: `${m.id}-value`,
                        text: formatMetricTotal(m, win.total),
                      }),
                      m.unit === '' ? '' : ` ${m.unit}`,
                    ),
                  h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 4 }).children(
                    Icon(h, {
                      icon: up ? ArrowUp : ArrowDown,
                      size: 12,
                      color: deltaColor,
                    }),
                    h.text
                      .style({
                        ...smallMuted,
                        fontWeight: '500',
                        color: deltaColor,
                        fontVariant: ['tabular-nums'],
                      })
                      .children(fmtPct(Math.abs(win.pct), 1)),
                  ),
                ),
                dashboardSparklineSvg(win.current, on),
              );
          }),
        ),
        h.view
          .style({ padding: 20, gap: 12, borderBottomWidth: 1, borderColor: theme.line })
          .children(
            h.text.style({ ...bodyText, fontWeight: '600' }).children(`${metric.noun} by day`),
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              })
              .children(
                h.text.style(mutedText).children(`Compare with the ${range.days} days before`),
                Switch(h, {
                  key: 'metrics-dashboard-compare',
                  checked: model.compare,
                  onCheckedChange: (on) => Message.ToggledCompare({ on }),
                  label: `Compare with the ${range.days} days before`,
                }),
              ),
            h.text
              .style(mutedText)
              .children(`${metric.noun} peaked on ${fmtWeekdayMonthDay(peakDate)}.`),
            h.view.style({ flexDirection: 'row', gap: 8 }).children(
              h.view
                .prop('accessible', false)
                .style({
                  width: 44,
                  height: 220,
                  justifyContent: 'space-between',
                  alignItems: 'flex-end',
                })
                .children(
                  ticks.map((t, k) => h.text.key(`tick-${k}`).style(smallMuted).children(money(t))),
                ),
              h.view.style({ flex: 1, gap: 6 }).children(
                Pan(h, {
                  element: h.view
                    .style({ height: 220, width: '100%' })
                    .on('layout', ({ layout }) =>
                      Message.MeasuredChart({ width: layout.width, height: layout.height }),
                    )
                    .on('pointerDown', ({ offsetX }) =>
                      Message.ChartHovered({ index: indexAtX(offsetX) }),
                    )
                    .on('pointerMove', ({ offsetX }) =>
                      Message.ChartHovered({ index: indexAtX(offsetX) }),
                    ),
                  props: { threshold: 2, axis: 'x' },
                  onMove: (g) => Message.ChartHovered({ index: indexAtX(g.moveX) }),
                }).children(
                  dashboardTrendSvg({
                    current: w.current,
                    before: w.before,
                    compare: model.compare,
                    domainLow,
                    domainHigh,
                    width: model.chartWidth,
                    height: model.chartHeight,
                    chartAt,
                    lineColor: theme.line,
                    fgColor: theme.fg,
                    surfaceColor: theme.surface,
                  }),
                ),
                h.view
                  .prop('accessible', false)
                  .style({ flexDirection: 'row', justifyContent: 'space-between' })
                  .children(
                    h.text.style(smallMuted).children(firstDate ? fmtMonthDay(firstDate) : ''),
                    h.text.style(smallMuted).children(midDate ? fmtMonthDay(midDate) : ''),
                    h.text.style(smallMuted).children(lastDate ? fmtMonthDay(lastDate) : ''),
                  ),
              ),
            ),
            activeText === '' ? undefined : h.text.style(smallMuted).children(activeText),
          ),
        h.view
          .style({ padding: 20, gap: 20 })
          .children(
            splitSection('Busiest clinics', DASHBOARD_CLINICS, bookings.total),
            splitSection('How patients booked', DASHBOARD_CHANNELS, bookings.total),
          ),
      );
  },
});

/**
 * Metrics dashboard: pick a range and a figure, read its trend against the
 * period before, and see where it came from.
 */
export function BlockMetricsDashboard<M>(
  h: ThemedH<M>,
  options: BlockMetricsDashboardOptions = {},
) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
