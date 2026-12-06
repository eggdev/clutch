import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  EXPLORER_METRICS,
  METRIC_BLUE,
  METRIC_GOOD_INK,
  METRIC_RANGES,
  METRIC_WARN_INK,
  clamp,
  fmtMonthDay,
  fmtSignedPct,
} from '@repo/design-system/ui/block-metric-explorer-data';
import type { BlockMetricExplorerOptions } from '@repo/design-system/ui/block-metric-explorer-options';
import {
  BlockMetricExplorerMessage as Message,
  blockMetricExplorerSpec,
  blockMetricExplorerState,
  blockMetricExplorerView,
} from '@repo/design-system/ui/block-metric-explorer-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import {
  METRIC_CHART_HEIGHT,
  metricExplorerChartSvg,
} from '@repo/design-system/ui/native/internal/block-metric-explorer-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Control = Native.component({ ...blockMetricExplorerSpec, reads: nativeThemeReads }).make({
  ...blockMetricExplorerState,
  view: (h: ThemedH<typeof Message.Type>, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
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
      clamp(Math.round((x / Math.max(1, model.chartWidth)) * (count - 1)), 0, count - 1);

    const pillPicker = (
      label: string,
      options: ReadonlyArray<{ readonly value: string; readonly label: string }>,
      current: string,
      onSelect: (value: string) => typeof Message.Type,
    ) =>
      h.view
        .prop('accessible', true)
        .prop('accessibilityRole', 'radiogroup')
        .prop('accessibilityLabel', label)
        .style({ ...chrome.picker.view, flexWrap: 'wrap', gap: 4 })
        .children(
          options.map((opt) => {
            const active = opt.value === current;
            return Pressable(h, {
              onPress: onSelect(opt.value),
              props: { pressedStyle: { opacity: 0.85 } },
            })
              .key(opt.value)
              .prop('accessible', true)
              .prop('accessibilityRole', 'radio')
              .prop('accessibilityLabel', opt.label)
              .prop('accessibilityState', { checked: active })
              .style({
                ...chrome.pickerItem.view,
                paddingHorizontal: 10,
                paddingVertical: 6,
                backgroundColor: active ? theme.press : 'transparent',
              })
              .children(
                h.text
                  .style({
                    ...chrome.pickerItem.text,
                    ...(active ? chrome.pickerItemOn.text : {}),
                  })
                  .children(opt.label),
              );
          }),
        );

    const pinDate = pin === null ? undefined : dates[pin];
    const shownDate = dates[shown];
    const blueHex = nativeColor(METRIC_BLUE);
    const diffHex =
      shown === pin ? theme.fgMuted : nativeColor(good ? METRIC_GOOD_INK : METRIC_WARN_INK);

    return h.view.style(chrome.card.view).children(
      h.view
        .style({
          ...chrome.header.view,
          flexWrap: 'wrap',
          gap: 12,
        })
        .children(
          h.view
            .style(chrome.headerLead.view)
            .children(
              h.text.style(chrome.title.text).children('Compare two weeks'),
              h.text.style(chrome.subtitle.text).children('Fernhill clinics, updated Oct 31'),
            ),
          pillPicker('Range', METRIC_RANGES, model.range, (range) =>
            Message.PickedRange({ range }),
          ),
        ),
      h.view
        .style({
          paddingHorizontal: 16,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderColor: theme.line,
        })
        .children(
          pillPicker(
            'Metric',
            EXPLORER_METRICS.map((m) => ({ value: m.id, label: m.label })),
            model.metric,
            (id) => Message.PickedMetric({ metric: id }),
          ),
        ),
      h.view.style({ padding: 16, gap: 16 }).children(
        h.text.style({ ...bodyText, fontWeight: '500' }).children(metric.title),
        h.view.style({ flexDirection: 'row', gap: 8 }).children(
          h.view
            .style({
              width: 44,
              height: METRIC_CHART_HEIGHT,
              justifyContent: 'space-between',
              alignItems: 'flex-end',
            })
            .children(
              ticks.toReversed().map((t, i) =>
                h.text
                  .key(`y${i}`)
                  .style({ ...smallMuted, fontVariant: ['tabular-nums'] })
                  .children(metric.format(t)),
              ),
            ),
          h.view
            .style({ flex: 1, height: METRIC_CHART_HEIGHT })
            .prop('accessible', true)
            .prop('accessibilityLabel', `${metric.title} chart`)
            .on('layout', ({ layout }) => Message.MeasuredChart({ width: layout.width }))
            .on('pointerDown', ({ offsetX }) => Message.Activated({ index: indexAtX(offsetX) }))
            .children(
              metricExplorerChartSvg({
                values: window,
                domainMin: fit.min,
                domainMax: fit.max,
                ticks,
                width: model.chartWidth,
                pin,
                hover: hasHover ? shown : null,
                last,
                lineColor: theme.line,
                fgColor: theme.fg,
                surfaceColor: theme.surface,
              }),
            ),
        ),
        h.view
          .style({
            paddingLeft: 52,
            flexDirection: 'row',
            justifyContent: 'space-between',
          })
          .children(
            h.text.style(smallMuted).children(dates[0] ? fmtMonthDay(dates[0]) : ''),
            h.text.style(smallMuted).children(dates[mid] ? fmtMonthDay(dates[mid]) : ''),
            h.text.style(smallMuted).children(dates[last] ? fmtMonthDay(dates[last]) : ''),
          ),
        h.view
          .style({
            borderTopWidth: 1,
            borderColor: theme.line,
            paddingTop: 14,
            gap: 14,
          })
          .children(
            h.view.style({ gap: 4 }).children(
              h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
                h.view.style({
                  width: 8,
                  height: 8,
                  backgroundColor: theme.fg,
                  transform: [{ rotate: '45deg' }],
                }),
                h.text.style(mutedText).children('Pinned'),
              ),
              pinValue === null
                ? h.text.key('none').style(mutedText).children('None')
                : h.text
                    .key('val')
                    .style({ ...bodyText, fontSize: 16, fontWeight: '600' })
                    .children(
                      RollingNumber(h, {
                        key: 'metric-explorer-pinned',
                        text: metric.format(pinValue),
                      }),
                    ),
              pinValue !== null && pinDate !== undefined
                ? h.text
                    .key('when')
                    .style(mutedText)
                    .children(`Week of ${fmtMonthDay(pinDate)}`)
                : undefined,
              pinValue === null
                ? undefined
                : Pressable(h, {
                    onPress: Message.Unpinned(),
                    props: { pressedStyle: { opacity: 0.7 } },
                  })
                    .key('clear')
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', 'Clear pin')
                    .children(
                      h.text
                        .style({ ...mutedText, textDecorationLine: 'underline' })
                        .children('Clear pin'),
                    ),
            ),
            h.view.style({ gap: 4 }).children(
              h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
                h.view.style({
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: blueHex,
                }),
                h.text
                  .style(mutedText)
                  .children(hasHover && shown !== last ? 'Hovered week' : 'This week'),
              ),
              h.text.style({ ...bodyText, fontSize: 16, fontWeight: '600' }).children(
                RollingNumber(h, {
                  key: 'metric-explorer-shown',
                  text: metric.format(shownValue),
                }),
              ),
              h.text
                .style(mutedText)
                .children(shownDate ? `Week of ${fmtMonthDay(shownDate)}` : ''),
            ),
            h.view.style({ gap: 4 }).children(
              h.text.style(mutedText).children('Difference'),
              diff === null
                ? h.text.key('none').style(mutedText).children('None')
                : h.view
                    .key('val')
                    .style({ flexDirection: 'row', alignItems: 'baseline', gap: 8 })
                    .children(
                      h.text
                        .style({
                          ...bodyText,
                          fontSize: 16,
                          fontWeight: '600',
                          color: diffHex,
                        })
                        .children(
                          RollingNumber(h, {
                            key: 'metric-explorer-diff',
                            text: metric.diff(diff),
                          }),
                        ),
                      metric.showPct && pinValue !== null
                        ? h.text.style(mutedText).children(fmtSignedPct(pct))
                        : undefined,
                    ),
              diff === null
                ? undefined
                : h.text
                    .key('note')
                    .style(mutedText)
                    .children(shown === pin ? 'The pinned week itself' : 'from the pinned week'),
            ),
          ),
      ),
    );
  },
});

export function BlockMetricExplorer<M>(h: ThemedH<M>, options: BlockMetricExplorerOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
