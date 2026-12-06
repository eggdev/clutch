import { Pressable } from '@effect/ui-native/kit';
import {
  KPI_BLUE,
  kpiEndDate,
  kpiFmtInt,
  kpiFmtPct,
  kpiFmtWeekdayMonthDay,
  kpiLinePath,
  kpiPctChange,
  kpiSplitByClinic,
  kpiWindowOf,
} from '@repo/design-system/ui/block-kpi-drilldown-data';
import type { KpiMetric } from '@repo/design-system/ui/block-kpi-drilldown-data';
import { BlockKpiDrilldownMessage as Message } from '@repo/design-system/ui/block-kpi-drilldown-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowDown, ArrowUp, X } from 'lucide';

export function kpiNativeDeltaBadge(
  h: ThemedH<typeof Message.Type>,
  theme: NativePalette,
  pct: number,
  good: 'up' | 'down',
) {
  const up = pct >= 0;
  const favorable = (up && good === 'up') || (!up && good === 'down');
  const fg = favorable ? theme.successFg : theme.errorFg;
  const bg = favorable ? theme.successTint : theme.errorTint;
  return h.view
    .style({
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      borderRadius: 999,
      paddingHorizontal: 8,
      paddingVertical: 2,
      backgroundColor: bg,
    })
    .children(
      Icon(h, { icon: up ? ArrowUp : ArrowDown, size: 12, color: fg }),
      h.text
        .style({
          fontFamily: nativeMetrics.fontFamily,
          fontSize: 12,
          fontWeight: '500',
          color: fg,
        })
        .children(kpiFmtPct(Math.abs(pct))),
    );
}

export function kpiNativeDetailView(
  h: ThemedH<typeof Message.Type>,
  theme: NativePalette,
  k: KpiMetric,
  days: number,
  showBefore: boolean,
) {
  const chrome = blockChrome(theme);
  const blue = nativeColor(KPI_BLUE);
  const w = kpiWindowOf(k, days);
  let peak = 0;
  for (let i = 1; i < w.current.length; i++) {
    if ((w.current[i] ?? 0) > (w.current[peak] ?? 0)) {
      peak = i;
    }
  }
  const peakDate = w.dates[peak] ?? kpiEndDate;
  const rows = kpiSplitByClinic(k, w.total, w.totalBefore);
  const maxShare = Math.max(...rows.map((r) => r.share));
  const allVals = showBefore ? [...w.current, ...w.before] : w.current;
  const lo = Math.min(...allVals);
  const hi = Math.max(...allVals);
  const currentPath = kpiLinePath(w.current, lo, hi);
  const areaPath = `${currentPath} L 100 100 L 0 100 Z`;
  const beforePath = showBefore ? kpiLinePath(w.before, lo, hi) : '';

  const clinicRow = (
    name: string,
    now: number,
    was: number,
    share: number | null,
    total: boolean,
  ) =>
    h.view
      .key(name)
      .style({
        paddingVertical: 10,
        borderTopWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
        gap: 6,
      })
      .children(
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
                fontWeight: total ? '600' : '400',
                color: theme.fg,
              })
              .children(name),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 10 }).children(
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 14,
                  fontWeight: total ? '600' : '400',
                  color: theme.fg,
                })
                .children(kpiFmtInt(now)),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 13,
                  color: theme.fgMuted,
                })
                .children(kpiFmtInt(was)),
              kpiNativeDeltaBadge(h, theme, kpiPctChange(now, was), k.good),
            ),
          ),
        share === null
          ? null
          : h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
              h.view
                .style({
                  flex: 1,
                  height: 6,
                  borderRadius: 999,
                  backgroundColor: theme.press,
                  overflow: 'hidden',
                })
                .children(
                  h.view.style({
                    height: 6,
                    width: `${(share / maxShare) * 100}%`,
                    borderRadius: 999,
                    backgroundColor: blue,
                  }),
                ),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 12,
                  color: theme.fgMuted,
                  width: 44,
                  textAlign: 'right',
                })
                .children(`${(share * 100).toFixed(1)}%`),
            ),
      );

  return h.view
    .key('detail')
    .style({ padding: 16, gap: 14 })
    .children(
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
        })
        .children(
          h.view.style({ gap: 4 }).children(
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: 14,
                color: theme.fgMuted,
              })
              .children(k.label),
            RollingNumber(h, { key: 'kpi-detail-value', text: kpiFmtInt(w.total) }),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
              kpiNativeDeltaBadge(h, theme, w.pct, k.good),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 12,
                  color: theme.fgMuted,
                })
                .children(`vs ${kpiFmtInt(w.totalBefore)} before`),
            ),
          ),
          Pressable(h, {
            onPress: Message.Closed(),
            props: { pressedStyle: { opacity: 0.85 } },
          })
            .key('close-detail')
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', 'Close')
            .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.outline.view })
            .children(
              Icon(h, { icon: X, size: 14, color: theme.fg }),
              h.text.style({ ...chrome.button.text, ...chrome.outline.text }).children('Close'),
            ),
        ),
      h.text
        .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 13, color: theme.fgMuted })
        .children(`${k.label} peaked on ${kpiFmtWeekdayMonthDay(peakDate)}.`),
      chartSurface
        .style({ width: '100%', height: 150 })
        .prop('vbWidth', 100)
        .prop('vbHeight', 100)
        .prop('bbWidth', 320)
        .prop('bbHeight', 150)
        .children(
          beforePath
            ? chartPath
                .prop('d', beforePath)
                .prop('fill', 'none')
                .prop('stroke', theme.fgMuted)
                .prop('strokeWidth', 1.25)
            : null,
          chartPath
            .prop('d', areaPath)
            .prop('fill', blue)
            .prop('fillOpacity', 0.12)
            .prop('stroke', 'none'),
          chartPath
            .prop('d', currentPath)
            .prop('fill', 'none')
            .prop('stroke', blue)
            .prop('strokeWidth', 2),
        ),
      h.view.style({ gap: 4 }).children(
        h.text
          .style({
            fontFamily: nativeMetrics.fontFamily,
            fontSize: 14,
            fontWeight: '500',
            color: theme.fg,
            marginBottom: 4,
          })
          .children(`${k.label} by clinic`),
        ...rows.map((r) => clinicRow(r.name, r.now, r.was, r.share, false)),
        clinicRow('All clinics', w.total, w.totalBefore, null, true),
      ),
    );
}
