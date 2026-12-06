import { Pan, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  FORECAST_DAYS,
  FORECAST_TODAY_DAY,
  FORECAST_USAGES,
  clamp,
  fmtInt,
  fmtK,
  fmtMonthDay,
  fmtPct,
  fmtUsd2,
  fmtWeekdayMonthDay,
  forecastDayDate,
} from '@repo/design-system/ui/block-usage-forecast-data';
import type { BlockUsageForecastOptions } from '@repo/design-system/ui/block-usage-forecast-options';
import {
  BlockUsageForecastMessage as Message,
  blockUsageForecastSpec,
  blockUsageForecastState,
  blockUsageForecastView,
} from '@repo/design-system/ui/block-usage-forecast-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { BlockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { Icon } from '@repo/design-system/ui/native/icon';
import { forecastSurfaceSvg } from '@repo/design-system/ui/native/internal/block-usage-forecast-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { GripVertical, Minus, Plus } from 'lucide';

const Control = Native.component({ ...blockUsageForecastSpec, reads: nativeThemeReads }).make({
  ...blockUsageForecastState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const {
      usage,
      rows,
      budget,
      crossing,
      headline,
      usedPct,
      costMid,
      costLow,
      costHigh,
      noExtra,
      ticks,
      activeIndex,
      activeRow,
      handleText,
    } = blockUsageForecastView(model);

    const firstDate = rows[0]?.date ?? forecastDayDate(1);
    const todayDate = rows[FORECAST_TODAY_DAY - 1]?.date ?? forecastDayDate(FORECAST_TODAY_DAY);
    const lastDate = rows[FORECAST_DAYS - 1]?.date ?? forecastDayDate(FORECAST_DAYS);
    const labelText = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fgMuted,
    };
    const valueText = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      fontWeight: '500' as const,
      color: theme.fg,
    };
    const subText = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 18,
      color: theme.fgMuted,
    };

    const stat = (id: string, label: string, value: string, sub: string, last = false) =>
      h.view
        .key(id)
        .style({
          paddingHorizontal: 20,
          paddingVertical: 12,
          borderBottomWidth: last ? 0 : 1,
          borderColor: theme.line,
        })
        .children(
          h.text.style(labelText).children(label),
          h.text
            .style(valueText)
            .children(
              RollingNumber(h, { key: `usage-${id}`, text: value }),
              id === 'cost' ? '' : ` ${usage.unit}`,
            ),
          h.text.style(subText).children(sub),
        );

    const stepButton = (key: string, label: string, delta: number, icon: typeof Plus) =>
      Pressable(h, {
        onPress: Message.StepBudget({ delta }),
        props: { pressedStyle: { opacity: 0.85 } },
      })
        .key(key)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .style({
          ...chrome.button.view,
          ...chrome.outline.view,
          width: 32,
          height: 32,
          borderRadius: 8,
        })
        .children(Icon(h, { icon, size: 14, color: theme.fg }));

    const indexAtX = (x: number) =>
      clamp(
        Math.round((x / Math.max(1, model.plotWidth)) * (FORECAST_DAYS - 1)),
        0,
        FORECAST_DAYS - 1,
      );

    return h.view
      .key('usage-forecast')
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
              .style(chrome.headerLead.view)
              .children(
                h.text
                  .prop('accessibilityRole', 'header')
                  .style(chrome.title.text)
                  .children('Usage this billing period'),
                h.text
                  .style(chrome.subtitle.text)
                  .children(
                    `Day ${FORECAST_TODAY_DAY} of ${FORECAST_DAYS}, ends ${fmtMonthDay(lastDate)}`,
                  ),
              ),
            BlockRangePicker(h, {
              key: 'usage-forecast-tabs',
              label: 'Usage',
              options: FORECAST_USAGES.map((x) => ({ value: x.id, label: x.tab })),
              value: usage.id,
              onChange: (value) => Message.PickedTab({ tab: value }),
            }),
          ),
        h.text
          .prop('accessibilityLiveRegion', 'polite')
          .style({
            paddingHorizontal: 20,
            paddingVertical: 16,
            borderBottomWidth: 1,
            borderColor: theme.line,
            fontFamily: nativeMetrics.fontFamily,
            fontSize: nativeMetrics.textTitle,
            lineHeight: 28,
            fontWeight: '600',
            color: theme.fg,
          })
          .children(headline),
        h.view
          .style({ borderBottomWidth: 1, borderColor: theme.line })
          .children(
            stat('used', 'Used so far', fmtInt(usage.used), `${fmtPct(usedPct)} of budget`),
            stat(
              'projected',
              `By ${fmtMonthDay(lastDate)}`,
              fmtInt(usage.projected),
              `${fmtInt(usage.low)} to ${fmtInt(usage.high)}`,
            ),
            stat(
              'cost',
              'Extra cost',
              fmtUsd2(costMid),
              noExtra ? 'None expected' : `${fmtUsd2(costLow)} to ${fmtUsd2(costHigh)}`,
              true,
            ),
          ),
        h.view.style({ padding: 16, gap: 12 }).children(
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            })
            .children(
              h.view
                .prop('accessible', true)
                .prop('accessibilityRole', 'adjustable')
                .prop('accessibilityLabel', 'Budget')
                .prop('accessibilityValue', {
                  min: usage.step,
                  max: usage.top,
                  now: budget,
                  text: handleText,
                })
                .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
                .on('accessibilityAction', ({ actionName }) =>
                  Message.StepBudget({
                    delta: actionName === 'increment' ? usage.step : -usage.step,
                  }),
                )
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 12,
                  height: 32,
                  borderRadius: nativeMetrics.radiusPill,
                  borderWidth: 1,
                  borderColor: theme.line,
                  backgroundColor: theme.bg,
                })
                .children(
                  Icon(h, { icon: GripVertical, size: 12, color: theme.fgMuted }),
                  h.text
                    .style({
                      ...subText,
                      color: theme.fg,
                      fontWeight: '500',
                      fontVariant: ['tabular-nums'],
                    })
                    .children(`Budget ${fmtInt(budget)}`),
                ),
              h.view
                .style({ flexDirection: 'row', gap: 8 })
                .children(
                  stepButton('budget-down', 'Decrease budget', -usage.step, Minus),
                  stepButton('budget-up', 'Increase budget', usage.step, Plus),
                ),
            ),
          h.view.style({ flexDirection: 'row', gap: 8 }).children(
            h.view
              .prop('accessible', false)
              .style({
                width: 40,
                height: 220,
                justifyContent: 'space-between',
                alignItems: 'flex-end',
              })
              .children(
                ticks
                  .toReversed()
                  .map((tick) => h.text.key(`y-${tick}`).style(subText).children(fmtK(tick))),
              ),
            h.view.style({ flex: 1, gap: 6 }).children(
              Pan(h, {
                element: h.view
                  .style({ height: 220, width: '100%' })
                  .on('layout', ({ layout }) =>
                    Message.Measured({ width: layout.width, height: layout.height }),
                  )
                  .on('pointerDown', ({ offsetX }) =>
                    Message.HoveredDay({ index: indexAtX(offsetX) }),
                  )
                  .on('pointerMove', ({ offsetX }) =>
                    Message.HoveredDay({ index: indexAtX(offsetX) }),
                  ),
                props: { threshold: 2, axis: 'x' },
                onMove: (g) => Message.HoveredDay({ index: indexAtX(g.moveX) }),
              }).children(
                forecastSurfaceSvg({
                  usage,
                  rows,
                  budget,
                  crossing,
                  ticks,
                  activeIndex,
                  activeRow,
                  width: model.plotWidth,
                  height: model.plotHeight,
                  lineColor: theme.line,
                  fgColor: theme.fg,
                  surfaceColor: theme.surface,
                }),
              ),
              h.view
                .prop('accessible', false)
                .style({ flexDirection: 'row', justifyContent: 'space-between' })
                .children(
                  h.text.style(subText).children(fmtMonthDay(firstDate)),
                  h.text.style(subText).children(fmtMonthDay(todayDate)),
                  h.text.style(subText).children(fmtMonthDay(lastDate)),
                ),
            ),
          ),
          activeRow === undefined
            ? undefined
            : h.view
                .style({
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: theme.line,
                  backgroundColor: theme.bg,
                  padding: 12,
                  gap: 4,
                })
                .children(
                  h.text
                    .style(subText)
                    .children(
                      `${fmtWeekdayMonthDay(activeRow.date)}${activeRow.forecast ? ', forecast' : ''}`,
                    ),
                  h.text
                    .style(valueText)
                    .children(
                      `${activeRow.forecast ? 'Forecast' : 'Used so far'}: ${fmtInt(activeRow.y)} ${usage.unit} (${fmtPct((activeRow.y / budget) * 100)} of budget)`,
                    ),
                ),
        ),
      );
  },
});

/**
 * Usage forecast: cumulative usage so far, linear projection with confidence band,
 * and an adjustable budget threshold that updates crossing date and extra cost.
 */
export function BlockUsageForecast<M>(h: ThemedH<M>, options: BlockUsageForecastOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
