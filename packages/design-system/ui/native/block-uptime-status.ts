import { Pan, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { statusLabel } from '@repo/design-system/ui/block-colors';
import type { Status } from '@repo/design-system/ui/block-colors';
import {
  BAR_INK,
  REMINDERS_INDEX,
  UPTIME_DAYS,
  UPTIME_FIRST_DAY,
  UPTIME_POINTS,
  UPTIME_SERVICES,
  clamp,
  fmtCount,
  fmtMonthDay,
  fmtWeekdayMonthDay,
  incidentOn,
  pointTime,
  serviceByIndex,
  statusOn,
  uptimeDayDate,
} from '@repo/design-system/ui/block-uptime-status-data';
import type { BlockUptimeStatusOptions } from '@repo/design-system/ui/block-uptime-status-options';
import {
  BlockUptimeStatusMessage as Message,
  blockUptimeStatusSpec,
  blockUptimeStatusState,
  blockUptimeStatusView,
} from '@repo/design-system/ui/block-uptime-status-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import {
  nativeStatusMark,
  renderNativeIncidentsPane,
} from '@repo/design-system/ui/native/internal/block-uptime-status-parts';
import {
  uptimeResponseSvg,
  uptimeStripSvg,
} from '@repo/design-system/ui/native/internal/block-uptime-status-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Control = Native.component({ ...blockUptimeStatusSpec, reads: nativeThemeReads }).make({
  ...blockUptimeStatusState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const {
      sim,
      selected,
      service,
      series,
      domainLow,
      domainHigh,
      ticks,
      avgMs,
      barService,
      barDay,
      chartAt,
      chartValue,
      listed,
      opened,
      uptimeOf,
      statusOf,
    } = blockUptimeStatusView(model);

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

    const dayAtX = (x: number) =>
      clamp(Math.floor((x / Math.max(1, model.stripWidth)) * UPTIME_DAYS), 0, UPTIME_DAYS - 1);
    const chartIndexAtX = (x: number) =>
      clamp(
        Math.round((x / Math.max(1, model.chartWidth)) * (UPTIME_POINTS - 1)),
        0,
        UPTIME_POINTS - 1,
      );

    const serviceRow = (i: number) => {
      const s = serviceByIndex(i);
      const checked = selected === i;
      const status = statusOf(i);
      const activeDay = barService === i ? barDay : -1;
      const found = activeDay >= 0 ? incidentOn(i, activeDay, sim) : undefined;
      return h.view
        .key(`row-${i}`)
        .style({
          paddingHorizontal: 20,
          paddingVertical: 12,
          gap: 8,
          backgroundColor: checked ? theme.panelTint : 'transparent',
        })
        .children(
          Pressable(h, {
            onPress: Message.Selected({ index: i }),
            props: { pressedStyle: { opacity: 0.85 } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'radio')
            .prop(
              'accessibilityLabel',
              `${s.name}, ${statusLabel[status]}, ${uptimeOf(i).toFixed(2)}% uptime over 90 days`,
            )
            .prop('accessibilityState', { checked })
            .style({ flexDirection: 'row', alignItems: 'center', gap: 10 })
            .children(
              h.view
                .style({
                  width: 16,
                  height: 16,
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: checked ? theme.accent : theme.fgMuted,
                  alignItems: 'center',
                  justifyContent: 'center',
                })
                .children(
                  checked
                    ? h.view.style({
                        width: 8,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: theme.accent,
                      })
                    : undefined,
                ),
              h.text
                .prop('numberOfLines', 1)
                .style({ ...bodyText, fontWeight: '500', flex: 1 })
                .children(s.name),
              h.view
                .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
                .children(
                  nativeStatusMark(h, status, 14),
                  h.text.style(bodyText).children(statusLabel[status]),
                ),
              h.text
                .style({ ...bodyText, fontVariant: ['tabular-nums'] })
                .children(
                  RollingNumber(h, { key: `uptime-${i}`, text: uptimeOf(i).toFixed(2) }),
                  '%',
                ),
            ),
          h.view
            .on('layout', ({ layout }) => Message.MeasuredStrip({ width: layout.width }))
            .on('pointerDown', ({ offsetX }) =>
              Message.BarClicked({ service: i, day: dayAtX(offsetX) }),
            )
            .children(uptimeStripSvg(i, sim, activeDay, model.stripWidth)),
          activeDay >= 0
            ? h.text
                .style(smallMuted)
                .children(
                  `${fmtWeekdayMonthDay(uptimeDayDate(activeDay))}: ${statusLabel[statusOn(i, activeDay, sim)]}${found ? ` — ${found.title} (${found.minutes} min)` : ''}`,
                )
            : undefined,
        );
    };

    const swatch = (status: Status, label: string, height: number) =>
      h.view
        .key(`legend-${status}`)
        .style({ flexDirection: 'row', alignItems: 'flex-end', gap: 6 })
        .children(
          h.view.style({
            width: 4,
            height,
            borderRadius: 2,
            backgroundColor: nativeColor(BAR_INK[status]),
          }),
          h.text.style(smallMuted).children(label),
        );

    return h.view
      .key('uptime-status')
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
            h.view.style({ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }).children(
              nativeStatusMark(h, sim ? 'risk' : 'good', 20),
              h.view.style({ flex: 1, minWidth: 0 }).children(
                h.text
                  .prop('accessibilityRole', 'header')
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 18,
                    lineHeight: 26,
                    fontWeight: '600',
                    color: theme.fg,
                  })
                  .children(
                    sim
                      ? `${serviceByIndex(REMINDERS_INDEX).name} at risk`
                      : `All ${UPTIME_SERVICES.length} services good`,
                  ),
                h.text
                  .style(chrome.subtitle.text)
                  .children(
                    sim ? 'Simulation, no clinic is affected' : 'Fernhill status, last 90 days',
                  ),
              ),
            ),
            Pressable(h, {
              onPress: Message.ToggledSimulation(),
              props: { pressedStyle: { opacity: 0.85 } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', sim ? 'End simulation' : 'Simulate incident')
              .prop('accessibilityState', { selected: sim })
              .style({
                ...chrome.button.view,
                ...chrome.h8.view,
                ...chrome.outline.view,
                alignSelf: 'flex-start',
              })
              .children(
                h.text
                  .style({ ...chrome.button.text, ...chrome.outline.text })
                  .children(sim ? 'End simulation' : 'Simulate incident'),
              ),
          ),
        h.view
          .prop('accessibilityRole', 'radiogroup')
          .prop('accessibilityLabel', 'Service shown in the response time chart')
          .style({ paddingTop: 8 })
          .children(UPTIME_SERVICES.map((_, i) => serviceRow(i))),
        h.view
          .style({
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingHorizontal: 20,
            paddingBottom: 14,
            paddingTop: 6,
          })
          .children(
            h.view
              .style({ flexDirection: 'row', gap: 14, alignItems: 'flex-end' })
              .children(
                swatch('good', 'Good', 14),
                swatch('watch', 'Watch', 9),
                swatch('risk', 'At risk', 4),
              ),
            h.text.style(smallMuted).children(`${fmtMonthDay(UPTIME_FIRST_DAY)} – Today`),
          ),
        h.view.style({ padding: 20, gap: 10, borderTopWidth: 1, borderColor: theme.line }).children(
          h.text.style({ ...bodyText, fontWeight: '500' }).children('Response time'),
          h.text
            .style(mutedText)
            .children(
              `${service.name} averaged `,
              RollingNumber(h, { key: 'avg', text: fmtCount(avgMs) }),
              ' ms over 24 hours.',
            ),
          h.view.style({ flexDirection: 'row', gap: 8 }).children(
            h.view
              .prop('accessible', false)
              .style({
                width: 38,
                height: 180,
                justifyContent: 'space-between',
                alignItems: 'flex-end',
              })
              .children(
                ticks.map((t, k) =>
                  h.text.key(`tick-${k}`).style(smallMuted).children(fmtCount(t)),
                ),
              ),
            h.view.style({ flex: 1, gap: 6 }).children(
              Pan(h, {
                element: h.view
                  .style({ height: 180, width: '100%' })
                  .on('layout', ({ layout }) =>
                    Message.MeasuredChart({ width: layout.width, height: layout.height }),
                  )
                  .on('pointerDown', ({ offsetX }) =>
                    Message.ChartHovered({ index: chartIndexAtX(offsetX) }),
                  )
                  .on('pointerMove', ({ offsetX }) =>
                    Message.ChartHovered({ index: chartIndexAtX(offsetX) }),
                  ),
                props: { threshold: 2, axis: 'x' },
                onMove: (g) => Message.ChartHovered({ index: chartIndexAtX(g.moveX) }),
              }).children(
                uptimeResponseSvg({
                  series,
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
                  h.text.style(smallMuted).children(pointTime(0).long),
                  h.text.style(smallMuted).children(pointTime(24).clock),
                  h.text.style(smallMuted).children(pointTime(UPTIME_POINTS - 1).clock),
                ),
            ),
          ),
          chartAt >= 0 && chartValue !== undefined
            ? h.text
                .style(smallMuted)
                .children(`${pointTime(chartAt).long}: ${fmtCount(chartValue)} ms`)
            : undefined,
        ),
        renderNativeIncidentsPane(h, { listed, opened, selected }),
      );
  },
});

/**
 * Service status page: five services over 90 days as daily status strips, a
 * 24-hour response time chart, incident drill-down and live outage simulation.
 */
export function BlockUptimeStatus<M>(h: ThemedH<M>, options: BlockUptimeStatusOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
