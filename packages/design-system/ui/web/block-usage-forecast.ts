import {
  FORECAST_DAYS,
  FORECAST_TODAY_DAY,
  FORECAST_USAGES,
  fmtInt,
  fmtMonthDay,
  fmtPct,
  fmtUsd2,
  forecastDayDate,
} from '@repo/design-system/ui/block-usage-forecast-data';
import type { BlockUsageForecastOptions } from '@repo/design-system/ui/block-usage-forecast-options';
import {
  BlockUsageForecastMessage as Message,
  blockUsageForecastSpec,
  blockUsageForecastState,
  blockUsageForecastView,
} from '@repo/design-system/ui/block-usage-forecast-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { BlockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { renderForecastChart } from '@repo/design-system/ui/web/internal/block-usage-forecast-chart';
import { blockUsageForecastWeb as web } from '@repo/design-system/ui/web/internal/block-usage-forecast.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockUsageForecastSpec).make({
  ...blockUsageForecastState,
  view: (h, model) => {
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

    const lastDate = rows[FORECAST_DAYS - 1]?.date ?? forecastDayDate(FORECAST_DAYS);
    const stat = (id: string, label: string, value: string, sub: string, last = false) =>
      h.div
        .key(id)
        .class(css(web.stat, !last && web.statRule))
        .children(
          h.span.class(css(web.statLabel)).children(label),
          h.span
            .class(css(web.statValue))
            .children(
              RollingNumber(h, { key: `usage-${id}`, text: value }),
              id === 'cost' ? undefined : h.span.key('unit').children(` ${usage.unit}`),
            ),
          h.span.class(css(web.statSub)).children(sub),
        );

    return h.section
      .attr('aria-labelledby', 'usage-forecast-title')
      .class(css(blockChrome.card), h.props.className)
      .children(
        h.header.class(css(web.header)).children(
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2
                .attr('id', 'usage-forecast-title')
                .class(css(blockChrome.title))
                .children('Usage this billing period'),
              h.p
                .class(css(blockChrome.subtitle))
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
        h.h3.attr('aria-live', 'polite').class(css(web.headline)).children(headline),
        h.div
          .class(css(web.stats))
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
        renderForecastChart(h, {
          usage,
          rows,
          budget,
          crossing,
          ticks,
          activeIndex,
          activeRow,
          handleText,
        }),
      );
  },
});

/**
 * Usage forecast: cumulative usage so far, linear projection with confidence band,
 * and a draggable budget line that updates crossing date and extra cost.
 */
export function BlockUsageForecast<M>(h: Html.H<M>, options: BlockUsageForecastOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
