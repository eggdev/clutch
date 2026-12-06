import * as Native from '@effect/ui-native/Native';
import {
  SCATTER_BAD,
  SCATTER_CHANNEL_OPTIONS,
  SCATTER_GOOD,
  SCATTER_LAST,
  SCATTER_SKY,
  SCATTER_TARGET_COST,
  SCATTER_TARGET_MONTHS,
  SCATTER_X,
  SCATTER_Y,
  SCATTER_ZONE_BG,
  fmtDec,
  fmtInt,
  fmtUsd,
  scatterCost,
  scatterPx,
  scatterPy,
} from '@repo/design-system/ui/block-connected-scatter-data';
import type { BlockConnectedScatterOptions } from '@repo/design-system/ui/block-connected-scatter-options';
import {
  BlockConnectedScatterMessage as Message,
  blockConnectedScatterSpec,
  blockConnectedScatterState,
  blockConnectedScatterView,
} from '@repo/design-system/ui/block-connected-scatter-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { BlockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import {
  chartPath,
  chartSurface,
  chartText,
} from '@repo/design-system/ui/native/internal/chart-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { Slider } from '@repo/design-system/ui/native/slider';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Pause, Play } from 'lucide';

const SVG_W = 320;
const SVG_H = 220;
const PAD_L = 32;
const PAD_R = 14;
const PAD_T = 12;
const PAD_B = 26;

const circlePath = (cx: number, cy: number, r: number) =>
  `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0`;

const Control = Native.component({ ...blockConnectedScatterSpec, reads: nativeThemeReads }).make({
  ...blockConnectedScatterState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { id, channel, index, row, ok, points, monthLabel, description } =
      blockConnectedScatterView(model);
    const sky = nativeColor(SCATTER_SKY);
    const good = nativeColor(SCATTER_GOOD);
    const bad = nativeColor(SCATTER_BAD);
    const zoneBg = nativeColor(SCATTER_ZONE_BG);

    const plotW = SVG_W - PAD_L - PAD_R;
    const plotH = SVG_H - PAD_T - PAD_B;
    const sx = (pctX: number) => PAD_L + (pctX / 100) * plotW;
    const sy = (pctY: number) => PAD_T + (pctY / 100) * plotH;

    const svgPoints = points.map((p) => ({ x: sx(p.x), y: sy(p.y) }));
    const pathFor = (n: number) =>
      svgPoints
        .slice(0, n + 1)
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' ');

    const zoneX = sx(scatterPx(SCATTER_TARGET_COST));
    const zoneY = sy(scatterPy(SCATTER_TARGET_MONTHS));
    const zoneW = zoneX - PAD_L;
    const zoneH = PAD_T + plotH - zoneY;

    const muted12 = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const stat = (label: string, value: string, key: string) =>
      h.view
        .key(key)
        .style({ width: '48%', gap: 2 })
        .children(
          h.text.style(muted12).children(label),
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: 20,
              lineHeight: 26,
              fontWeight: '600',
              color: theme.fg,
            })
            .children(RollingNumber(h, { key: `${key}-value`, text: value })),
        );

    const currentSvg = svgPoints[index] ?? svgPoints[0] ?? { x: PAD_L, y: PAD_T };

    return h.view
      .key('connected-scatter')
      .prop('accessibilityLabel', 'Cost of new clinics')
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
                  .children('Cost of new clinics'),
                h.text
                  .style(chrome.subtitle.text)
                  .children('Target: under $1,500, back in 12 months'),
              ),
            BlockRangePicker(h, {
              key: 'connected-scatter-channel',
              label: 'Channel',
              options: SCATTER_CHANNEL_OPTIONS,
              value: id,
              onChange: (value) => Message.PickedChannel({ value }),
            }),
          ),
        h.view.style({ padding: 16, gap: 12 }).children(
          h.view
            .prop('accessible', true)
            .prop('accessibilityRole', 'image')
            .prop('accessibilityLabel', `${channel.label}. ${description}`)
            .style({ alignItems: 'center' })
            .children(
              chartSurface
                .prop('vbWidth', SVG_W)
                .prop('vbHeight', SVG_H)
                .prop('bbWidth', SVG_W)
                .prop('bbHeight', SVG_H)
                .style({ width: SVG_W, height: SVG_H })
                .children(
                  ...SCATTER_Y.ticks.slice(0, -1).map((t) => {
                    const y = sy(scatterPy(t));
                    return chartPath
                      .key(`grid-${t}`)
                      .prop('d', `M ${PAD_L} ${y} L ${SVG_W - PAD_R} ${y}`)
                      .prop('stroke', theme.line)
                      .prop('strokeWidth', 1)
                      .prop('fill', 'none');
                  }),
                  chartPath
                    .key('zone')
                    .prop('d', `M ${PAD_L} ${zoneY} h ${zoneW} v ${zoneH} h ${-zoneW} Z`)
                    .prop('fill', zoneBg)
                    .prop('stroke', theme.fgMuted)
                    .prop('strokeWidth', 1)
                    .prop('strokeDasharray', [4, 4]),
                  chartText(PAD_L + 6, PAD_T + plotH - 8, 'Target zone', good, 'start', 10),
                  ...SCATTER_Y.ticks.map((t) =>
                    chartText(PAD_L - 6, sy(scatterPy(t)) + 3, String(t), theme.fgMuted, 'end', 10),
                  ),
                  ...SCATTER_X.ticks.map((t, i) => {
                    let anchor: 'start' | 'middle' | 'end' = 'middle';
                    if (i === 0) {
                      anchor = 'start';
                    } else if (i === SCATTER_X.ticks.length - 1) {
                      anchor = 'end';
                    }
                    return chartText(
                      sx(scatterPx(t)),
                      SVG_H - 6,
                      fmtUsd(t),
                      theme.fgMuted,
                      anchor,
                      9,
                    );
                  }),
                  chartPath
                    .key('ghost')
                    .prop('d', pathFor(SCATTER_LAST))
                    .prop('fill', 'none')
                    .prop('stroke', theme.fgMuted)
                    .prop('strokeOpacity', 0.45)
                    .prop('strokeWidth', 1)
                    .prop('strokeDasharray', [4, 4]),
                  chartPath
                    .key('trail')
                    .prop('d', pathFor(index))
                    .prop('fill', 'none')
                    .prop('stroke', sky)
                    .prop('strokeWidth', 1.75),
                  ...svgPoints.map((p, i) =>
                    i === index
                      ? null
                      : chartPath
                          .key(`dot-${i}`)
                          .prop('d', circlePath(p.x, p.y, i > index ? 2.5 : 3.5))
                          .prop('fill', i > index ? theme.fgMuted : sky)
                          .prop('fillOpacity', i > index ? 0.65 : 1),
                  ),
                  chartPath
                    .key('current')
                    .prop('d', circlePath(currentSvg.x, currentSvg.y, 6))
                    .prop('fill', sky),
                ),
            ),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 12 }).children(
            Button(h, {
              variant: 'outline',
              size: 'sm',
              onPress: Message.TogglePlay(),
            })
              .prop('accessibilityLabel', model.playing ? 'Pause' : 'Play')
              .children(
                Icon(h, { icon: model.playing ? Pause : Play, size: 14, color: theme.fg }),
                model.playing ? ' Pause' : ' Play',
              ),
            h.view.style({ flex: 1, gap: 6 }).children(
              h.view.style({ flexDirection: 'row', justifyContent: 'space-between' }).children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 13,
                    fontWeight: '500',
                    color: theme.fg,
                  })
                  .children('Month'),
                h.text.style(muted12).children(monthLabel),
              ),
              Slider(h, {
                key: 'connected-scatter-month',
                value: [index],
                min: 0,
                max: SCATTER_LAST,
                step: 1,
                onValueChange: ([next]) =>
                  next === undefined ? undefined : Message.Scrubbed({ index: next }),
                attrs: { 'aria-label': 'Month' },
              }),
            ),
          ),
        ),
        h.view
          .style({
            padding: 20,
            gap: 12,
            borderTopWidth: 1,
            borderColor: theme.line,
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
                    fontWeight: '500',
                    color: theme.fg,
                  })
                  .children(monthLabel),
                h.text
                  .prop('role', 'status')
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 13,
                    fontWeight: '500',
                    color: ok ? good : bad,
                  })
                  .children(ok ? 'In target' : 'Out of target'),
              ),
            h.view
              .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 12 })
              .children(
                stat('Spend', fmtUsd(row.spend), 'spend'),
                stat('Clinics won', fmtInt(row.won), 'won'),
                stat('Cost per clinic', fmtUsd(scatterCost(row)), 'cost'),
                stat('Months to earn back', fmtDec(row.months), 'months'),
              ),
          ),
      );
  },
});

export function BlockConnectedScatter<M>(
  h: ThemedH<M>,
  options: BlockConnectedScatterOptions = {},
) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
