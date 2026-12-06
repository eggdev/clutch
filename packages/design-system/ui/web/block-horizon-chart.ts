import {
  BAND_OPTIONS,
  HORIZON_DAYS,
  HORIZON_START,
  ROW_H,
  ROW_PITCH,
  SORT_OPTIONS,
  addDays,
  bandColor,
  bandLabel,
  bandPath,
  fmtMonthDay,
  fmtNumber,
  fmtWeekdayMonthDay,
  signedPct,
  spokenGap,
} from '@repo/design-system/ui/block-horizon-chart-data';
import type { HorizonSeries } from '@repo/design-system/ui/block-horizon-chart-data';
import type { BlockHorizonChartOptions } from '@repo/design-system/ui/block-horizon-chart-options';
import {
  BlockHorizonChartMessage as Message,
  blockHorizonChartSpec,
  blockHorizonChartState,
  blockHorizonChartView,
} from '@repo/design-system/ui/block-horizon-chart-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { BlockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { horizonPlotTrack } from '@repo/design-system/ui/web/internal/block-horizon-chart-mount';
import { blockHorizonChartWeb as web } from '@repo/design-system/ui/web/internal/block-horizon-chart.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowDown, ArrowUp } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockHorizonChartSpec).make({
  ...blockHorizonChartState,
  view: (h, model) => {
    const { rows, count, cursor, day, date, aboveCount, summary, cursorSeries, crosshairX } =
      blockHorizonChartView(model);

    const legend = (label: string, up: boolean, side: 'above' | 'below') =>
      h.div
        .key(`legend-${label}`)
        .class(css(web.legendSide))
        .children(
          h.span
            .class(css(web.legendSideLabel))
            .children(Icon(h, { icon: up ? ArrowUp : ArrowDown, size: 12 }), label),
          ...Array.from({ length: count }, (_, i) =>
            h.span
              .key(`swatch-${label}-${i}`)
              .class(css(web.swatchItem))
              .children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(web.swatch))
                  .style({ backgroundColor: bandColor(side, i, count) }),
                bandLabel(i, count),
              ),
          ),
        );

    const strip = (s: HorizonSeries) =>
      h.svg
        .key(`strip-${s.name}`)
        .attrs({
          viewBox: `0 0 ${HORIZON_DAYS - 1} ${ROW_H}`,
          preserveAspectRatio: 'none',
          'aria-hidden': 'true',
          height: String(ROW_H),
        })
        .class(css(web.stripSvg))
        .children(
          ...Array.from({ length: count }, (_, i) =>
            h.path
              .key(`up-${i}`)
              .attrs({ d: bandPath(s.gap, 1, i, count), fill: bandColor('above', i, count) }),
          ),
          ...Array.from({ length: count }, (_, i) =>
            h.path
              .key(`down-${i}`)
              .attrs({ d: bandPath(s.gap, -1, i, count), fill: bandColor('below', i, count) }),
          ),
        );

    return h.section
      .class(css(blockChrome.card))
      .attr('aria-labelledby', 'horizon-chart-title')
      .children(
        h.header.class(css(blockChrome.header)).children(
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2
                .attr('id', 'horizon-chart-title')
                .class(css(blockChrome.title))
                .children('Bookings by appointment type'),
              h.p.class(css(blockChrome.subtitle)).children('Each day against its own average'),
            ),
          h.div.class(css(web.headerControls)).children(
            h.div
              .key('sort')
              .class(css(web.controlGroup))
              .children(
                h.span.class(css(web.controlLabel)).attr('aria-hidden', 'true').children('Sort'),
                BlockRangePicker(h, {
                  key: 'horizon-sort',
                  label: 'Sort rows by',
                  options: SORT_OPTIONS,
                  value: model.sort,
                  onChange: (value) => Message.PickedSort({ value }),
                }),
              ),
            h.div
              .key('bands')
              .class(css(web.controlGroup))
              .children(
                h.span.class(css(web.controlLabel)).attr('aria-hidden', 'true').children('Bands'),
                BlockRangePicker(h, {
                  key: 'horizon-bands',
                  label: 'Number of bands',
                  options: BAND_OPTIONS,
                  value: String(count),
                  onChange: (value) => Message.PickedBands({ value }),
                }),
              ),
          ),
        ),
        h.div.class(css(web.body)).children(
          h.div
            .key('legend')
            .attr('aria-hidden', 'true')
            .class(css(web.legend))
            .children(legend('Above', true, 'above'), legend('Below', false, 'below')),
          h.div
            .key('axis')
            .class(css(web.axisRow))
            .children(
              h.span.key('type').children('Type'),
              h.div
                .key('dates')
                .attr('aria-hidden', 'true')
                .class(css(web.dateTrack))
                .children(
                  h.span.key('d0').class(css(web.dateLeft)).children(fmtMonthDay(HORIZON_START)),
                  h.span
                    .key('d1')
                    .class(css(web.dateMid))
                    .style({ left: `${(41 / (HORIZON_DAYS - 1)) * 100}%` })
                    .children(fmtMonthDay(addDays(HORIZON_START, 41))),
                  h.span
                    .key('d2')
                    .class(css(web.dateRight))
                    .children(fmtMonthDay(addDays(HORIZON_START, HORIZON_DAYS - 1))),
                ),
              h.span
                .key('latest')
                .class(css(web.latestHead, blockChromeWeb.tabular))
                .children(cursor === null ? 'Latest' : fmtMonthDay(date)),
            ),
          h.div
            .key('rows')
            .class(css(web.rowsGrid))
            .children(
              h.div
                .key('names')
                .class(css(web.namesCol))
                .children(
                  ...rows.map((s) =>
                    h.span.key(`name-${s.name}`).class(css(web.nameCell)).children(s.name),
                  ),
                ),
              h.div
                .key('plot')
                .class(css(web.plot))
                .attr('role', 'application')
                .attr('tabindex', '0')
                .attr(
                  'aria-label',
                  'Daily bookings for twelve appointment types. Left and right move one day, Shift with an arrow moves a week, and up and down choose a type.',
                )
                .attr('aria-describedby', 'horizon-chart-summary')
                .on('focus', Message.Focused())
                .on('blur', Message.Blurred())
                .on(
                  'keydown',
                  ({ key, shift }) => {
                    const at = cursor ?? { day: HORIZON_DAYS - 1, row: 0 };
                    const step = shift ? 7 : 1;
                    let msg: typeof Message.Type | undefined;
                    if (key === 'ArrowLeft') {
                      msg = Message.Moved({ day: at.day - step, row: at.row });
                    } else if (key === 'ArrowRight') {
                      msg = Message.Moved({ day: at.day + step, row: at.row });
                    } else if (key === 'ArrowUp') {
                      msg = Message.Moved({ day: at.day, row: at.row - 1 });
                    } else if (key === 'ArrowDown') {
                      msg = Message.Moved({ day: at.day, row: at.row + 1 });
                    } else if (key === 'Home') {
                      msg = Message.Moved({ day: 0, row: at.row });
                    } else if (key === 'End') {
                      msg = Message.Moved({ day: HORIZON_DAYS - 1, row: at.row });
                    } else if (key === 'Escape') {
                      msg = Message.Left();
                    }
                    return msg;
                  },
                  { preventDefault: true },
                )
                .onMount(horizonPlotTrack({ on: '1' }))
                .children(
                  h.div
                    .key('strips')
                    .class(css(web.stripsCol))
                    .children(...rows.map(strip)),
                  cursor === null
                    ? ''
                    : h.div
                        .key('crosshair')
                        .attr('aria-hidden', 'true')
                        .class(css(web.crosshair))
                        .style({ left: `${crosshairX}%` })
                        .children(
                          h.span.key('line').class(css(web.crosshairLine)),
                          h.span
                            .key('dot')
                            .class(css(web.crosshairDot))
                            .style({ top: `${cursor.row * ROW_PITCH + ROW_H / 2}px` }),
                        ),
                  cursor === null || cursorSeries === null
                    ? ''
                    : h.div
                        .key('tip')
                        .class(css(web.tip))
                        .style({
                          top: `${cursor.row * ROW_PITCH + ROW_H / 2}px`,
                          ...(crosshairX > 55
                            ? { right: `${100 - crosshairX}%`, marginRight: '14px' }
                            : { left: `${crosshairX}%`, marginLeft: '14px' }),
                        })
                        .children(
                          h.p.class(css(web.tipDate)).children(fmtWeekdayMonthDay(date)),
                          h.div
                            .class(css(web.tipRow))
                            .children(
                              h.span
                                .class(css(web.tipLabel))
                                .children(`${cursorSeries.name} bookings`),
                              h.span
                                .class(css(web.tipValue, blockChromeWeb.tabular))
                                .children(fmtNumber(cursorSeries.values[day] ?? 0)),
                            ),
                          h.div
                            .class(css(web.tipRow))
                            .children(
                              h.span.class(css(web.tipLabel)).children('Against its average'),
                              h.span
                                .class(css(web.tipValue, blockChromeWeb.tabular))
                                .children(
                                  Math.round(Math.abs(cursorSeries.gap[day] ?? 0) * 100) === 0
                                    ? 'at its average'
                                    : `${Math.round(Math.abs(cursorSeries.gap[day] ?? 0) * 100)}% ${(cursorSeries.gap[day] ?? 0) > 0 ? 'above' : 'below'}`,
                                ),
                            ),
                          h.p
                            .class(css(web.tipFoot))
                            .children(`${aboveCount} of ${rows.length} types above their average`),
                        ),
                ),
              h.div
                .key('latest-col')
                .class(css(web.latestCol, blockChromeWeb.tabular))
                .children(
                  ...rows.map((s) => {
                    const g = s.gap[day] ?? 0;
                    return h.span
                      .key(`latest-${s.name}`)
                      .class(css(web.latestCell))
                      .children(
                        Icon(h, { icon: g >= 0 ? ArrowUp : ArrowDown, size: 12 }),
                        signedPct(g),
                        h.span.class(css(blockChromeWeb.srOnly)).children(spokenGap(g)),
                      );
                  }),
                ),
            ),
          h.p
            .key('summary')
            .attr('id', 'horizon-chart-summary')
            .attr('role', 'status')
            .class(css(blockChromeWeb.srOnly))
            .children(summary),
        ),
      );
  },
});

/**
 * Horizon chart: twelve daily appointment-type series folded into bands above
 * and below their average, with sorting, band count, crosshair and keyboard scrub.
 */
export function BlockHorizonChart<M>(h: Html.H<M>, options: BlockHorizonChartOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
