import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { fill } from '@repo/design-system/ui/block-analytics';
import { clamp } from '@repo/design-system/ui/block-metric-explorer-data';
import type { BlockMetricExplorerOptions } from '@repo/design-system/ui/block-metric-explorer-options';
import {
  BlockMetricExplorerMessage as Message,
  blockMetricExplorerSpec,
  blockMetricExplorerState,
  blockMetricExplorerEmit,
  blockMetricExplorerProps,
  blockMetricExplorerView,
} from '@repo/design-system/ui/block-metric-explorer-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { StatusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import {
  METRIC_CHART_HEIGHT,
  metricExplorerChartSvg,
} from '@repo/design-system/ui/native/internal/block-metric-explorer-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** The card while the weeks load, fail or have none. */
function statusCard(
  h: ThemedH<typeof Message.Type>,
  p: typeof blockMetricExplorerSpec.props.Type,
  v: ReturnType<typeof blockMetricExplorerView>,
  header: Native.NoTextInput<typeof Message.Type, never>,
) {
  return h.view
    .prop('accessibilityLabel', p.title)
    .prop('accessibilityState', { busy: p.status === 'loading' })
    .style(blockChrome(h.reads.theme).card.view)
    .children(
      header,
      StatusBody(h, {
        status: p.status,
        errorMessage: p.errorMessage,
        retry: p.canRetry ? Message.Retried() : undefined,
        empty: p.empty,
        isEmpty: v.isEmpty,
        labels: v.labels,
        rows: 6,
        ready: () => null,
      }),
    );
}

const Control = Native.component({ ...blockMetricExplorerSpec, reads: nativeThemeReads }).make({
  ...blockMetricExplorerState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const p = h.props;
    const v = blockMetricExplorerView(p, model);
    const {
      labels: words,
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
      pct,
      hasHover,
    } = v;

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
    const blueHex = theme.data1Fill;
    const diffHex = { good: theme.successFg, bad: theme.warningFg, even: theme.fgMuted }[v.tone];

    const header = h.view
      .style({
        ...chrome.header.view,
        flexWrap: 'wrap',
        gap: 12,
      })
      .children(
        h.view
          .style(chrome.headerLead.view)
          .children(
            h.text.prop('accessibilityRole', 'header').style(chrome.title.text).children(p.title),
            p.subtitle !== '' && h.text.style(chrome.subtitle.text).children(p.subtitle),
          ),
        pillPicker(words.range, v.rangeOptions, model.range, (range) =>
          Message.PickedRange({ range }),
        ),
      );
    if (p.status !== 'ready' || v.isEmpty) {
      return statusCard(h, p, v, header);
    }

    return h.view.style(chrome.card.view).children(
      header,
      h.view
        .style({
          paddingHorizontal: 16,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderColor: theme.line,
        })
        .children(
          pillPicker(words.metric, v.metricOptions, model.metric, (id) =>
            Message.PickedMetric({ metric: id }),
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
                  .children(v.format(t)),
              ),
            ),
          h.view
            .style({ flex: 1, height: METRIC_CHART_HEIGHT })
            .prop('accessible', true)
            .prop('accessibilityLabel', fill(words.chartName, { title: metric.title }))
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
                seriesColor: theme.data1Fill,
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
            h.text.style(smallMuted).children(dates[0] ? v.fmtMonthDay(dates[0]) : ''),
            h.text.style(smallMuted).children(dates[mid] ? v.fmtMonthDay(dates[mid]) : ''),
            h.text.style(smallMuted).children(dates[last] ? v.fmtMonthDay(dates[last]) : ''),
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
                h.text.style(mutedText).children(words.pinned),
              ),
              pinValue === null
                ? h.text.key('none').style(mutedText).children(words.none)
                : h.text
                    .key('val')
                    .style({ ...bodyText, fontSize: 16, fontWeight: '600' })
                    .children(
                      RollingNumber(h, {
                        key: 'metric-explorer-pinned',
                        text: v.format(pinValue),
                      }),
                    ),
              pinValue !== null && pinDate !== undefined
                ? h.text.key('when').style(mutedText).children(v.weekOf(pinDate))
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
                    .prop('accessibilityLabel', words.clearPin)
                    .children(
                      h.text
                        .style({ ...mutedText, textDecorationLine: 'underline' })
                        .children(words.clearPin),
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
                  .children(hasHover && shown !== last ? words.hoveredWeek : words.thisWeek),
              ),
              h.text.style({ ...bodyText, fontSize: 16, fontWeight: '600' }).children(
                RollingNumber(h, {
                  key: 'metric-explorer-shown',
                  text: v.format(shownValue),
                }),
              ),
              h.text.style(mutedText).children(v.weekOf(shownDate)),
            ),
            h.view.style({ gap: 4 }).children(
              h.text.style(mutedText).children(words.difference),
              diff === null
                ? h.text.key('none').style(mutedText).children(words.none)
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
                            text: v.diffText(diff),
                          }),
                        ),
                      metric.kind === 'count' && pinValue !== null
                        ? h.text.style(mutedText).children(v.signedPct(pct))
                        : undefined,
                    ),
              diff === null
                ? undefined
                : h.text
                    .key('note')
                    .style(mutedText)
                    .children(shown === pin ? words.pinnedItself : words.fromPinned),
            ),
          ),
      ),
    );
  },
});

/**
 * Weekly metrics on a line chart. Pin a week, then tap any other week to read
 * how far the metric moved from it.
 */
export function BlockMetricExplorer<M>(h: ThemedH<M>, options: BlockMetricExplorerOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: blockMetricExplorerProps(options),
    onEmit: blockMetricExplorerEmit(options),
  });
}
