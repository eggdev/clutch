import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  BAD_COLOR,
  FLAT_BELOW,
  GOOD_COLOR,
  SCALE_OPTIONS,
  SORT_OPTIONS,
  WEEKS,
  cellGeometry,
  fmtInt,
  fmtPct,
  weekLabel,
} from '@repo/design-system/ui/block-small-multiples-data';
import type { Clinic } from '@repo/design-system/ui/block-small-multiples-data';
import type { BlockSmallMultiplesOptions } from '@repo/design-system/ui/block-small-multiples-options';
import {
  BlockSmallMultiplesMessage as Message,
  blockSmallMultiplesSpec,
  blockSmallMultiplesState,
  blockSmallMultiplesView,
} from '@repo/design-system/ui/block-small-multiples-state';
import { dotPath } from '@repo/design-system/ui/chart-traces';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { BlockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { Switch } from '@repo/design-system/ui/native/switch';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from 'lucide';

const sp = nativeMetrics.spacing;
const PLOT_W = 140;
const PLOT_H = 68;

const Control = Native.component({ ...blockSmallMultiplesSpec, reads: nativeThemeReads }).make({
  ...blockSmallMultiplesState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { order, at, total, shared } = blockSmallMultiplesView(model);
    const first = weekLabel(0);
    const last = weekLabel(WEEKS - 1);
    const goodColor = nativeColor(GOOD_COLOR);
    const badColor = nativeColor(BAD_COLOR);

    const renderCell = (c: Clinic, index: number) => {
      const geom = cellGeometry(c, shared, PLOT_W, PLOT_H);
      const value = c.series[at] ?? 0;
      const flat = Math.abs(c.growth) < FLAT_BELOW;
      const up = c.growth >= 0;
      const colorHex = nativeColor(c.color);
      const cx = geom.x(at);
      const cy = geom.y(value);

      return h.view
        .key(c.name)
        .prop('accessible', true)
        .prop(
          'accessibilityLabel',
          `${c.name}, ${fmtInt(value)}, ${up ? 'up' : 'down'} ${fmtPct(Math.abs(c.growth), 1)}`,
        )
        .style({
          width: '50%',
          paddingHorizontal: sp * 3.5,
          paddingVertical: sp * 3.5,
          borderBottomWidth: index < order.length - 2 ? 1 : 0,
          borderRightWidth: index % 2 === 0 ? 1 : 0,
          borderColor: theme.line,
          opacity: model.dim && flat ? 0.45 : 1,
        })
        .children(
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: sp,
            })
            .children(
              h.text
                .prop('numberOfLines', 1)
                .style({
                  flex: 1,
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 13,
                  fontWeight: '500',
                  color: theme.fg,
                })
                .children(c.name),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 13,
                  fontWeight: '600',
                  fontVariant: ['tabular-nums'],
                  color: theme.fg,
                })
                .children(RollingNumber(h, { key: `${c.name}-v`, text: fmtInt(value) })),
            ),
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: sp, marginTop: 2 })
            .children(
              Icon(h, {
                icon: up ? ArrowUp : ArrowDown,
                size: 12,
                color: up ? goodColor : badColor,
              }),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 12,
                  fontWeight: '500',
                  fontVariant: ['tabular-nums'],
                  color: up ? goodColor : badColor,
                })
                .children(fmtPct(Math.abs(c.growth), 1)),
            ),
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'stretch',
              gap: sp * 2,
              marginTop: sp * 2.5,
            })
            .children(
              chartSurface
                .style({ width: PLOT_W, height: PLOT_H })
                .prop('vbWidth', PLOT_W)
                .prop('vbHeight', PLOT_H)
                .prop('bbWidth', PLOT_W)
                .prop('bbHeight', PLOT_H)
                .children(
                  chartPath
                    .key('area')
                    .prop('d', geom.areaD)
                    .prop('fill', colorHex)
                    .prop('fillOpacity', 0.14)
                    .prop('stroke', 'none'),
                  chartPath
                    .key('total')
                    .prop('d', geom.totalD)
                    .prop('fill', 'none')
                    .prop('stroke', theme.fgMuted)
                    .prop('strokeOpacity', 0.55)
                    .prop('strokeWidth', 1)
                    .prop('strokeDasharray', [2, 2]),
                  chartPath
                    .key('line')
                    .prop('d', geom.lineD)
                    .prop('fill', 'none')
                    .prop('stroke', colorHex)
                    .prop('strokeWidth', 1.75),
                  model.hover >= 0 &&
                    chartPath
                      .key('cross')
                      .prop('d', `M ${cx} 0 L ${cx} ${PLOT_H}`)
                      .prop('fill', 'none')
                      .prop('stroke', theme.fgMuted)
                      .prop('strokeOpacity', 0.5)
                      .prop('strokeWidth', 1),
                  chartPath
                    .key('dot')
                    .prop(
                      'd',
                      dotPath({
                        x: cx,
                        y: cy,
                        r: 3.5,
                        fill: colorHex,
                        stroke: theme.surface,
                        kind: 'circle',
                        active: true,
                      }),
                    )
                    .prop('fill', colorHex)
                    .prop('stroke', theme.surface)
                    .prop('strokeWidth', 1.5),
                ),
              h.view.style({ justifyContent: 'space-between', alignItems: 'flex-end' }).children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 11,
                    fontVariant: ['tabular-nums'],
                    color: theme.fgMuted,
                  })
                  .children(fmtInt(geom.hi)),
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 11,
                    fontVariant: ['tabular-nums'],
                    color: theme.fgMuted,
                  })
                  .children(fmtInt(geom.lo)),
              ),
            ),
        );
    };

    return h.view
      .key('small-multiples')
      .style(chrome.card.view)
      .children(
        h.view
          .style(chrome.header.view)
          .children(
            h.view
              .style(chrome.headerLead.view)
              .children(
                h.text
                  .prop('accessibilityRole', 'header')
                  .style(chrome.title.text)
                  .children('Bookings by clinic'),
                h.text.style(chrome.subtitle.text).children(`Weekly bookings, ${first} to ${last}`),
              ),
          ),
        h.view
          .style({
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 3,
            gap: sp * 3,
            borderBottomWidth: 1,
            borderColor: theme.line,
          })
          .children(
            BlockRangePicker(h, {
              key: 'small-multiples-sort',
              label: 'Sort clinics by:',
              options: SORT_OPTIONS,
              value: model.sort,
              onChange: (sort) => Message.PickedSort({ sort }),
            }),
            BlockRangePicker(h, {
              key: 'small-multiples-scale',
              label: 'Scale:',
              options: SCALE_OPTIONS,
              value: model.scale,
              onChange: (scale) => Message.PickedScale({ scale }),
            }),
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
                  .children('Dim flat trends'),
                Switch(h, {
                  key: 'small-multiples-dim',
                  label: 'Dim flat trends',
                  checked: model.dim,
                  onCheckedChange: (on) => Message.DimmedFlat({ on }),
                }),
              ),
          ),
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 3,
            borderBottomWidth: 1,
            borderColor: theme.line,
          })
          .children(
            h.view
              .prop('accessibilityLiveRegion', 'polite')
              .style({ flexDirection: 'row', alignItems: 'baseline', gap: sp * 2 })
              .children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 14,
                    fontWeight: '500',
                    color: theme.fg,
                  })
                  .children(
                    model.hover < 0
                      ? `Latest week ${weekLabel(WEEKS - 1)}`
                      : `Week of ${weekLabel(model.hover)}`,
                  ),
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 14,
                    color: theme.fgMuted,
                  })
                  .children('Total'),
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 14,
                    fontWeight: '500',
                    color: theme.fg,
                  })
                  .children(
                    RollingNumber(h, { key: 'small-multiples-total', text: fmtInt(total) }),
                  ),
              ),
            h.view.style({ flexDirection: 'row', gap: sp * 1.5 }).children(
              Pressable(h, { onPress: Message.Nudged({ delta: -1 }) })
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', 'Previous week')
                .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.outline.view })
                .children(Icon(h, { icon: ChevronLeft, size: 14, color: theme.fg })),
              Pressable(h, { onPress: Message.Nudged({ delta: 1 }) })
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', 'Next week')
                .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.outline.view })
                .children(Icon(h, { icon: ChevronRight, size: 14, color: theme.fg })),
            ),
          ),
        h.view
          .style({ flexDirection: 'row', flexWrap: 'wrap' })
          .children(...order.map((c, i) => renderCell(c, i))),
        h.view
          .style({
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 3.5,
            borderTopWidth: 1,
            borderColor: theme.line,
          })
          .children(
            h.text
              .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 12, color: theme.fgMuted })
              .children(
                `Flat means bookings moved less than ${FLAT_BELOW.toFixed(1)}% over the half year.`,
              ),
          ),
      );
  },
});

/**
 * Small multiples: weekly bookings at eight clinics in eight small charts
 * that share one crosshair, a sort, an own or shared scale, and flat-trend dimming.
 */
export function BlockSmallMultiples<M>(h: ThemedH<M>, options: BlockSmallMultiplesOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
