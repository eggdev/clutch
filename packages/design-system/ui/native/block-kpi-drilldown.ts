import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  KPIS,
  KPI_RANGES,
  kpiAddDays,
  kpiEndDate,
  kpiFmtInt,
  kpiFmtMonthDay,
  kpiLinePath,
  kpiWindowOf,
} from '@repo/design-system/ui/block-kpi-drilldown-data';
import type { BlockKpiDrilldownOptions } from '@repo/design-system/ui/block-kpi-drilldown-options';
import {
  BlockKpiDrilldownMessage as Message,
  blockKpiDrilldownSpec,
  blockKpiDrilldownState,
} from '@repo/design-system/ui/block-kpi-drilldown-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Icon } from '@repo/design-system/ui/native/icon';
import {
  kpiNativeDeltaBadge,
  kpiNativeDetailView,
} from '@repo/design-system/ui/native/internal/block-kpi-drilldown-detail';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { Switch } from '@repo/design-system/ui/native/switch';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Maximize2 } from 'lucide';

const Control = Native.component({ ...blockKpiDrilldownSpec, reads: nativeThemeReads }).make({
  ...blockKpiDrilldownState,
  view: (h: ThemedH<typeof Message.Type>, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const range = KPI_RANGES.find((r) => r.value === model.range) ?? KPI_RANGES[1];
    const first = kpiAddDays(kpiEndDate, -(range.days - 1));
    const openKpi = model.open === null ? null : KPIS[model.open];

    return h.view.style(chrome.card.view).children(
      h.view
        .style({
          ...chrome.header.view,
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: 10,
        })
        .children(
          h.view
            .style({ gap: 2 })
            .children(
              h.text
                .prop('accessibilityRole', 'header')
                .style(chrome.title.text)
                .children('Clinic activity'),
              h.text
                .style(chrome.subtitle.text)
                .children(
                  `${kpiFmtMonthDay(first)} to ${kpiFmtMonthDay(kpiEndDate)}, five clinics`,
                ),
            ),
          h.view
            .style({
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              width: '100%',
            })
            .children(
              Switch(h, {
                key: 'kpi-drilldown-before',
                label: 'Show period before',
                checked: model.before,
                onCheckedChange: (on) => Message.ToggledBefore({ on }),
              }),
              h.view.style(chrome.picker.view).children(
                KPI_RANGES.map((opt) => {
                  const active = model.range === opt.value;
                  return Pressable(h, {
                    onPress: Message.PickedRange({ range: opt.value }),
                    props: { pressedStyle: { opacity: 0.8 } },
                  })
                    .key(`range-${opt.value}`)
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', opt.label)
                    .prop('accessibilityState', { selected: active })
                    .style({
                      ...chrome.pickerItem.view,
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      ...(active ? chrome.pickerItemOn.view : {}),
                    })
                    .children(
                      h.text
                        .style({
                          ...chrome.pickerItem.text,
                          ...(active ? chrome.pickerLabelOn.text : {}),
                        })
                        .children(opt.label),
                    );
                }),
              ),
            ),
        ),
      openKpi === undefined || openKpi === null || model.open === null
        ? h.view
            .key('tiles')
            .style({ padding: 8, gap: 8 })
            .children(
              ...KPIS.map((k, i) => {
                const w = kpiWindowOf(k, range.days);
                const lo = Math.min(...w.current);
                const hi = Math.max(...w.current);
                const span = Math.max(hi - lo, 1);
                const sparkPath = kpiLinePath(w.current, lo - span * 0.25, hi + span * 0.25);
                return Pressable(h, {
                  onPress: Message.Opened({ index: i }),
                  props: { pressedStyle: { opacity: 0.85 } },
                })
                  .key(k.id)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', `${k.label}: ${kpiFmtInt(w.total)}`)
                  .style({
                    padding: 16,
                    borderRadius: 10,
                    borderWidth: 1,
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
                            color: theme.fgMuted,
                          })
                          .children(k.label),
                        Icon(h, { icon: Maximize2, size: 14, color: theme.fgMuted }),
                      ),
                    RollingNumber(h, { key: `${k.id}-value`, text: kpiFmtInt(w.total) }),
                    h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
                      kpiNativeDeltaBadge(h, theme, w.pct, k.good),
                      h.text
                        .style({
                          fontFamily: nativeMetrics.fontFamily,
                          fontSize: 12,
                          color: theme.fgMuted,
                        })
                        .children('vs before'),
                    ),
                    chartSurface
                      .style({ width: '100%', height: 40, marginTop: 6 })
                      .prop('vbWidth', 100)
                      .prop('vbHeight', 100)
                      .prop('bbWidth', 280)
                      .prop('bbHeight', 40)
                      .children(
                        chartPath
                          .prop('d', sparkPath)
                          .prop('fill', 'none')
                          .prop('stroke', theme.fgMuted)
                          .prop('strokeWidth', 1.25),
                      ),
                  );
              }),
            )
        : kpiNativeDetailView(h, theme, openKpi, range.days, model.before),
    );
  },
});

export function BlockKpiDrilldown<M>(h: ThemedH<M>, options: BlockKpiDrilldownOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
