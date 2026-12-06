import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  HEX_R,
  HEX_W,
  MARKER_SPOTS,
  METRIC_OPTIONS,
  REGIONS,
  SHAPES,
  STEPS,
  VIEW,
  ZOOM,
  fmt,
  fmtDec,
  stepColorOklch,
} from '@repo/design-system/ui/block-choropleth-explorer-data';
import type { Region } from '@repo/design-system/ui/block-choropleth-explorer-data';
import type { BlockChoroplethExplorerOptions } from '@repo/design-system/ui/block-choropleth-explorer-options';
import {
  BlockChoroplethExplorerMessage as Message,
  blockChoroplethExplorerSpec,
  blockChoroplethExplorerState,
  blockChoroplethExplorerView,
} from '@repo/design-system/ui/block-choropleth-explorer-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowLeft } from 'lucide';

const Control = Native.component({ ...blockChoroplethExplorerSpec, reads: nativeThemeReads }).make({
  ...blockChoroplethExplorerState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const {
      metric,
      values,
      lo,
      hi,
      stepOf,
      order,
      highest,
      lowest,
      selected,
      focus,
      dimmed,
      rankOf,
    } = blockChoroplethExplorerView(model);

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

    const zoomShape = selected === null ? null : (SHAPES[model.selected] ?? null);
    const vbWidth = zoomShape === null ? VIEW.width : VIEW.width / ZOOM;
    const vbHeight = zoomShape === null ? VIEW.height : VIEW.height / ZOOM;
    const minX = zoomShape === null ? 0 : zoomShape.cx - vbWidth / 2;
    const minY = zoomShape === null ? 0 : zoomShape.cy - vbHeight / 2;

    const mapShapes = REGIONS.flatMap((r, i) => {
      const shape = SHAPES[i];
      if (shape === undefined) {
        return [];
      }
      const isSelected = model.selected === i;
      const fill = nativeColor(stepColorOklch(stepOf(metric.pick(r))));
      const stroke = isSelected ? theme.fg : theme.bg;
      const hex = chartPath
        .key(`hex-${i}`)
        .prop('d', shape.d)
        .prop('fill', fill)
        .prop('stroke', stroke)
        .prop('strokeWidth', isSelected ? 0.5 : 0.35)
        .prop('opacity', dimmed(i) && !isSelected ? 0.28 : 1);
      if (!isSelected) {
        return [hex];
      }
      const markers = r.clinics.map((c, k) => {
        const spot = (MARKER_SPOTS[Math.min(4, r.clinics.length)] ?? [])[k] ?? [0, 0];
        const cx = shape.cx + spot[0] * HEX_W * 0.47;
        const cy = shape.cy + spot[1] * HEX_R * 0.9;
        const radius = 0.5;
        return chartPath
          .key(`m-${c.name}`)
          .prop(
            'd',
            `M${cx - radius},${cy}a${radius},${radius} 0 1,0 ${2 * radius},0a${radius},${radius} 0 1,0 -${2 * radius},0`,
          )
          .prop('fill', theme.fg)
          .prop('stroke', theme.bg)
          .prop('strokeWidth', 0.15);
      });
      return [hex, ...markers];
    });

    const legend = Array.from({ length: STEPS }, (_, s) => {
      const from = lo + ((hi - lo) / STEPS) * s;
      const to = lo + ((hi - lo) / STEPS) * (s + 1);
      const count = values.filter((v) => stepOf(v) === s).length;
      const pressed = model.step === s;
      return Pressable(h, {
        onPress: Message.ToggledStep({ step: s }),
      })
        .key(`step-${s}`)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop(
          'accessibilityLabel',
          `From ${metric.format(from)} to ${metric.format(to)}, ${count} ${count === 1 ? 'region' : 'regions'}`,
        )
        .prop('accessibilityState', { selected: pressed })
        .style({ flex: 1, gap: 6 })
        .children(
          h.view.style({
            height: 8,
            borderRadius: 9999,
            backgroundColor: nativeColor(stepColorOklch(s)),
            opacity: model.step >= 0 && !pressed ? 0.4 : 1,
          }),
          h.text
            .style({ ...smallMuted, fontVariant: ['tabular-nums'] })
            .children(metric.format(from).replace(' days', '')),
        );
    });

    const listRow = (i: number, position: number) => {
      const r = REGIONS[i];
      if (r === undefined) {
        return null;
      }
      const isActive = focus === i;
      return Pressable(h, {
        onPress: Message.Opened({ index: i }),
      })
        .key(`row-${i}`)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop(
          'accessibilityLabel',
          `${r.name}: ${metric.format(metric.pick(r))}, ranked ${position + 1} of ${REGIONS.length}`,
        )
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          height: 38,
          gap: 10,
          borderRadius: 6,
          paddingHorizontal: 8,
          backgroundColor: isActive ? theme.press : 'transparent',
          opacity: dimmed(i) ? 0.4 : 1,
        })
        .children(
          h.text
            .style({
              ...smallMuted,
              width: 18,
              textAlign: 'right',
              fontVariant: ['tabular-nums'],
            })
            .children(String(position + 1)),
          h.view.style({
            width: 10,
            height: 10,
            borderRadius: 3,
            backgroundColor: nativeColor(stepColorOklch(stepOf(metric.pick(r)))),
          }),
          h.text.style({ ...bodyText, flex: 1 }).children(r.name),
          h.text
            .style({ ...mutedText, fontVariant: ['tabular-nums'] })
            .children(metric.format(metric.pick(r))),
        );
    };

    const detail = (r: Region, index: number) =>
      h.view
        .style({
          borderTopWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
          padding: 20,
          gap: 16,
        })
        .children(
          h.view.style({ alignItems: 'flex-start' }).children(
            Button(h, {
              variant: 'outline',
              size: 'sm',
              label: 'All regions',
              onPress: Message.Back(),
            }).children(Icon(h, { icon: ArrowLeft, size: 16, color: theme.fg })),
          ),
          h.view
            .style({ gap: 2 })
            .children(
              h.text.style({ ...bodyText, fontWeight: '500' }).children(r.name),
              h.text
                .style(mutedText)
                .children(
                  `Ranked ${rankOf(index)} of ${REGIONS.length} for ${metric.label.toLowerCase()}`,
                ),
            ),
          h.view.style({ gap: 4 }).children(
            h.view
              .style({
                flexDirection: 'row',
                borderBottomWidth: 1,
                borderStyle: 'solid',
                borderColor: theme.line,
                paddingVertical: 10,
              })
              .children(
                h.text.style({ ...mutedText, flex: 2 }).children('Clinic'),
                h.text.style({ ...mutedText, flex: 1, textAlign: 'right' }).children('Bookings'),
                h.text.style({ ...mutedText, flex: 1, textAlign: 'right' }).children('No-shows'),
                h.text.style({ ...mutedText, flex: 1, textAlign: 'right' }).children('Wait'),
              ),
            r.clinics.map((c) =>
              h.view
                .key(`clinic-${c.name}`)
                .style({
                  flexDirection: 'row',
                  borderBottomWidth: 1,
                  borderStyle: 'solid',
                  borderColor: theme.line,
                  paddingVertical: 10,
                })
                .children(
                  h.text.style({ ...bodyText, flex: 2 }).children(c.name),
                  h.text
                    .style({
                      ...bodyText,
                      flex: 1,
                      textAlign: 'right',
                      fontVariant: ['tabular-nums'],
                    })
                    .children(fmt(c.bookings)),
                  h.text
                    .style({
                      ...bodyText,
                      flex: 1,
                      textAlign: 'right',
                      fontVariant: ['tabular-nums'],
                    })
                    .children(`${fmtDec(c.noShows)}%`),
                  h.text
                    .style({
                      ...bodyText,
                      flex: 1,
                      textAlign: 'right',
                      fontVariant: ['tabular-nums'],
                    })
                    .children(fmtDec(c.wait)),
                ),
            ),
            h.view
              .key('region-total')
              .style({ flexDirection: 'row', paddingVertical: 10 })
              .children(
                h.text.style({ ...bodyText, flex: 2, fontWeight: '500' }).children('Region'),
                h.text
                  .style({
                    ...bodyText,
                    flex: 1,
                    textAlign: 'right',
                    fontWeight: '500',
                    fontVariant: ['tabular-nums'],
                  })
                  .children(fmt(r.bookings)),
                h.text
                  .style({
                    ...bodyText,
                    flex: 1,
                    textAlign: 'right',
                    fontWeight: '500',
                    fontVariant: ['tabular-nums'],
                  })
                  .children(`${fmtDec(r.noShows)}%`),
                h.text
                  .style({
                    ...bodyText,
                    flex: 1,
                    textAlign: 'right',
                    fontWeight: '500',
                    fontVariant: ['tabular-nums'],
                  })
                  .children(fmtDec(r.wait)),
              ),
          ),
        );

    return h.view.style(chrome.card.view).children(
      h.view.style({ ...chrome.header.view, flexWrap: 'wrap', gap: 12 }).children(
        h.view
          .style(chrome.headerLead.view)
          .children(
            h.text.style(chrome.title.text).children('Service regions'),
            h.text.style(chrome.subtitle.text).children(metric.subtitle()),
          ),
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            borderRadius: 9999,
            backgroundColor: theme.press,
            padding: 4,
          })
          .children(
            METRIC_OPTIONS.map((opt) =>
              Button(h, {
                variant: metric.id === opt.value ? 'secondary' : 'ghost',
                size: 'sm',
                label: opt.label,
                onPress: Message.PickedMetric({ value: opt.value }),
              }).key(opt.value),
            ),
          ),
      ),
      h.view
        .style({ padding: 20, gap: 16 })
        .children(
          h.text.style(mutedText).children(`${highest.name} is highest, ${lowest.name} lowest.`),
          chartSurface
            .prop('minX', minX)
            .prop('minY', minY)
            .prop('vbWidth', vbWidth)
            .prop('vbHeight', vbHeight)
            .prop('bbWidth', '100%')
            .prop('bbHeight', 240)
            .style({ width: '100%', height: 240 })
            .children(mapShapes),
          h.view.style({ flexDirection: 'row', gap: 10 }).children(legend),
        ),
      selected === null
        ? h.view
            .style({
              borderTopWidth: 1,
              borderStyle: 'solid',
              borderColor: theme.line,
              padding: 20,
              gap: 8,
            })
            .children(
              h.text.style({ ...bodyText, fontWeight: '500' }).children(metric.list),
              order.map((i, position) => listRow(i, position)),
            )
        : detail(selected, model.selected),
    );
  },
});

/** Choropleth hex-map explorer comparing 14 service regions with ranked list and clinic drilldown. */
export function BlockChoroplethExplorer<M>(
  h: ThemedH<M>,
  options: BlockChoroplethExplorerOptions = {},
) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
