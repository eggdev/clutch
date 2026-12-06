import { Pan } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  BAND_OPTIONS,
  HORIZON_DAYS,
  HORIZON_SERIES,
  HORIZON_START,
  ROW_H,
  ROW_PITCH,
  SORT_OPTIONS,
  addDays,
  bandColor,
  bandLabel,
  bandPath,
  clamp,
  fmtMonthDay,
  fmtNumber,
  fmtWeekdayMonthDay,
  signedPct,
} from '@repo/design-system/ui/block-horizon-chart-data';
import type { HorizonSeries } from '@repo/design-system/ui/block-horizon-chart-data';
import type { BlockHorizonChartOptions } from '@repo/design-system/ui/block-horizon-chart-options';
import {
  BlockHorizonChartMessage as Message,
  blockHorizonChartSpec,
  blockHorizonChartState,
  blockHorizonChartView,
} from '@repo/design-system/ui/block-horizon-chart-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { BlockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { Icon } from '@repo/design-system/ui/native/icon';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowDown, ArrowUp } from 'lucide';

const DEFAULT_PLOT_W = 220;

const Control = Native.component({ ...blockHorizonChartSpec, reads: nativeThemeReads }).make({
  ...blockHorizonChartState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { rows, count, cursor, day, date, aboveCount, cursorSeries, crosshairX } =
      blockHorizonChartView(model);
    const plotW = model.plotWidth > 0 ? model.plotWidth : DEFAULT_PLOT_W;

    const smallMuted = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };
    const rowText = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 13,
      lineHeight: 18,
      fontWeight: '500' as const,
      color: theme.fg,
    };

    const legendSide = (label: string, up: boolean, side: 'above' | 'below') =>
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', gap: 4 })
          .children(
            Icon(h, { icon: up ? ArrowUp : ArrowDown, size: 12, color: theme.fgMuted }),
            h.text.style(smallMuted).children(label),
          ),
        ...Array.from({ length: count }, (_, i) =>
          h.view
            .key(`swatch-${label}-${i}`)
            .style({ flexDirection: 'row', alignItems: 'center', gap: 4 })
            .children(
              h.view.style({
                width: 14,
                height: 10,
                borderRadius: 4,
                backgroundColor: bandColor(side, i, count),
              }),
              h.text.style(smallMuted).children(bandLabel(i, count)),
            ),
        ),
      );

    const strip = (s: HorizonSeries) => {
      const paths = [
        ...Array.from({ length: count }, (_, i) =>
          chartPath
            .key(`up-${i}`)
            .prop('d', bandPath(s.gap, 1, i, count))
            .prop('fill', bandColor('above', i, count)),
        ),
        ...Array.from({ length: count }, (_, i) =>
          chartPath
            .key(`down-${i}`)
            .prop('d', bandPath(s.gap, -1, i, count))
            .prop('fill', bandColor('below', i, count)),
        ),
      ];
      return h.view
        .key(`strip-${s.name}`)
        .style({
          height: ROW_H,
          width: '100%',
          overflow: 'hidden',
          borderRadius: 6,
          backgroundColor: theme.bg,
        })
        .children(
          chartSurface
            .key(`svg-${s.name}`)
            .style({ width: plotW, height: ROW_H })
            .prop('vbWidth', HORIZON_DAYS - 1)
            .prop('vbHeight', ROW_H)
            .prop('bbWidth', plotW)
            .prop('bbHeight', ROW_H)
            .prop('align', 'none')
            .children(paths),
        );
    };

    const scrubAt = (x: number, y: number) =>
      Message.Hovered({
        day: clamp(
          Math.round((clamp(x, 0, plotW) / plotW) * (HORIZON_DAYS - 1)),
          0,
          HORIZON_DAYS - 1,
        ),
        row: clamp(
          Math.floor(clamp(y, 0, rows.length * ROW_PITCH) / ROW_PITCH),
          0,
          HORIZON_SERIES.length - 1,
        ),
      });

    return h.view.style(chrome.card.view).children(
      h.view.style({ ...chrome.header.view, flexWrap: 'wrap', gap: 12 }).children(
        h.view
          .style(chrome.headerLead.view)
          .children(
            h.text.style(chrome.title.text).children('Bookings by appointment type'),
            h.text.style(chrome.subtitle.text).children('Each day against its own average'),
          ),
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }).children(
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 4 }).children(
            h.text.style(smallMuted).children('Sort'),
            BlockRangePicker(h, {
              key: 'horizon-sort',
              label: 'Sort rows by',
              options: SORT_OPTIONS,
              value: model.sort,
              onChange: (value) => Message.PickedSort({ value }),
            }),
          ),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 4 }).children(
            h.text.style(smallMuted).children('Bands'),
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
      h.view.style({ padding: 20, gap: 12 }).children(
        h.view
          .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 16 })
          .children(legendSide('Above', true, 'above'), legendSide('Below', false, 'below')),
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
          .children(
            h.text.style({ ...smallMuted, width: 108 }).children('Type'),
            h.view
              .style({ flex: 1, flexDirection: 'row', justifyContent: 'space-between' })
              .children(
                h.text.style(smallMuted).children(fmtMonthDay(HORIZON_START)),
                h.text.style(smallMuted).children(fmtMonthDay(addDays(HORIZON_START, 41))),
                h.text
                  .style(smallMuted)
                  .children(fmtMonthDay(addDays(HORIZON_START, HORIZON_DAYS - 1))),
              ),
            h.text
              .style({ ...smallMuted, width: 58, textAlign: 'right' })
              .children(cursor === null ? 'Latest' : fmtMonthDay(date)),
          ),
        h.view.style({ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }).children(
          h.view
            .style({ width: 108, gap: 4 })
            .children(
              ...rows.map((s) =>
                h.view
                  .key(`name-${s.name}`)
                  .style({ height: ROW_H, justifyContent: 'center' })
                  .children(h.text.style(rowText).children(s.name)),
              ),
            ),
          Pan(h, {
            onStart: (g) => scrubAt(g.moveX, g.moveY),
            onMove: (g) => scrubAt(g.moveX, g.moveY),
            onEnd: () => Message.Left(),
          })
            .style({ flex: 1, position: 'relative' })
            .on('layout', ({ layout }) =>
              Message.MeasuredPlot({ width: layout.width, height: layout.height }),
            )
            .children(
              h.view.style({ gap: 4 }).children(...rows.map(strip)),
              cursor === null
                ? undefined
                : h.view
                    .style({
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: `${crosshairX}%`,
                      width: 2,
                      backgroundColor: theme.fg,
                    })
                    .children(
                      h.view.style({
                        position: 'absolute',
                        top: cursor.row * ROW_PITCH + ROW_H / 2 - 5,
                        left: -4,
                        width: 10,
                        height: 10,
                        borderRadius: 5,
                        borderWidth: 2,
                        borderColor: '#60a5fa',
                        backgroundColor: theme.bg,
                      }),
                    ),
            ),
          h.view.style({ width: 58, gap: 4 }).children(
            ...rows.map((s) => {
              const g = s.gap[day] ?? 0;
              return h.view
                .key(`latest-${s.name}`)
                .style({
                  height: ROW_H,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: 2,
                })
                .children(
                  Icon(h, { icon: g >= 0 ? ArrowUp : ArrowDown, size: 12, color: theme.fgMuted }),
                  h.text.style(smallMuted).children(signedPct(g)),
                );
            }),
          ),
        ),
        cursorSeries === null
          ? undefined
          : h.view
              .style({
                borderRadius: 8,
                borderWidth: 1,
                borderStyle: 'solid',
                borderColor: theme.line,
                backgroundColor: theme.surfaceRaised,
                padding: 10,
                gap: 4,
              })
              .children(
                h.text.style(smallMuted).children(fmtWeekdayMonthDay(date)),
                h.text
                  .style({ ...rowText, fontWeight: '600' })
                  .children(
                    `${cursorSeries.name}: ${fmtNumber(cursorSeries.values[day] ?? 0)} bookings (${signedPct(cursorSeries.gap[day] ?? 0)})`,
                  ),
                h.text
                  .style(smallMuted)
                  .children(`${aboveCount} of ${rows.length} types above their average`),
              ),
      ),
    );
  },
});

/**
 * Horizon chart: twelve daily appointment-type series folded into bands above
 * and below their average, with sorting, band count and touch scrubbing.
 */
export function BlockHorizonChart<M>(h: ThemedH<M>, options: BlockHorizonChartOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
