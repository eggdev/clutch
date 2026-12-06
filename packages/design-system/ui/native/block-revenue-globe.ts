import { Pan, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { REGIONS, clock, fmtInt, usd } from '@repo/design-system/ui/block-revenue-globe-data';
import { circlePath } from '@repo/design-system/ui/block-revenue-globe-geo';
import type { BlockRevenueGlobeOptions } from '@repo/design-system/ui/block-revenue-globe-options';
import {
  BlockRevenueGlobeMessage as Message,
  blockRevenueGlobeSpec,
  blockRevenueGlobeState,
  blockRevenueGlobeView,
  buildGlobeScene,
} from '@repo/design-system/ui/block-revenue-globe-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { Slider } from '@repo/design-system/ui/native/slider';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Maximize, Minus, Pause, Play, Plus, RotateCw } from 'lucide';

const STAGE_W = 300;
const STAGE_H = 260;

const Control = Native.component({ ...blockRevenueGlobeSpec, reads: nativeThemeReads }).make({
  ...blockRevenueGlobeState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { t, totals, top, topMax, hours, hourMax, inReplay, status } =
      blockRevenueGlobeView(model);
    const scene = buildGlobeScene(model, STAGE_W, STAGE_H);
    const badgeColor = nativeColor(inReplay ? REGIONS.mea.color : REGIONS.americas.color);

    return h.view
      .prop('accessible', false)
      .prop('accessibilityLabel', 'Payments arriving in Larkfield')
      .style(chrome.card.view)
      .children(
        h.view
          .style(chrome.header.view)
          .children(
            h.view
              .style(chrome.headerLead.view)
              .children(
                h.text.style(chrome.title.text).children('Payments arriving in Larkfield'),
                h.text
                  .style(chrome.subtitle.text)
                  .children('22 cities settle to one head office. Wednesday 11 November.'),
              ),
          ),
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 8,
            paddingHorizontal: nativeMetrics.spacing * 5,
            paddingTop: nativeMetrics.spacing * 3,
          })
          .children(
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                borderRadius: 9999,
                backgroundColor: theme.press,
                paddingHorizontal: 10,
                paddingVertical: 4,
              })
              .children(
                h.view.style({
                  width: 6,
                  height: 6,
                  borderRadius: 9999,
                  backgroundColor: badgeColor,
                }),
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 12,
                    fontWeight: '500',
                    color: badgeColor,
                  })
                  .children(inReplay ? 'Replay' : 'Live'),
              ),
            h.text
              .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 14, color: theme.fg })
              .children(RollingNumber(h, { key: 'rg-clock', text: clock(t) })),
            Button(h, {
              variant: 'outline',
              size: 'sm',
              label: 'Replay today',
              onPress: Message.Replay(),
            }).children(Icon(h, { icon: RotateCw, size: 14, color: theme.fg })),
            Button(h, {
              variant: 'outline',
              size: 'icon-sm',
              label: model.spin ? 'Pause rotation' : 'Resume rotation',
              onPress: Message.ToggleSpin(),
            }).children(Icon(h, { icon: model.spin ? Pause : Play, size: 14, color: theme.fg })),
          ),
        Pan(h, {
          onMove: (g) => Message.Turned({ dyaw: g.dx * 0.01, dpitch: -g.dy * 0.01 }),
        })
          .key('globe-pan')
          .style({ alignItems: 'center', paddingTop: 12 })
          .children(
            chartSurface
              .style({ width: STAGE_W, height: STAGE_H })
              .prop('vbWidth', STAGE_W)
              .prop('vbHeight', STAGE_H)
              .prop('bbWidth', STAGE_W)
              .prop('bbHeight', STAGE_H)
              .children(
                chartPath
                  .key('ocean')
                  .prop('d', circlePath(scene.cx, scene.cy, scene.radius))
                  .prop('fill', '#161d27')
                  .prop('stroke', '#334155')
                  .prop('strokeWidth', 1),
                scene.dots.map((d, i) =>
                  chartPath
                    .key(`d-${i}`)
                    .prop('d', circlePath(d.x, d.y, 1.1))
                    .prop('fill', '#c4cede')
                    .prop('fillOpacity', d.alpha),
                ),
                scene.arcs.map((a, i) =>
                  chartPath
                    .key(`a-${i}`)
                    .prop('d', a.d)
                    .prop('fill', 'none')
                    .prop('stroke', nativeColor(a.color))
                    .prop('strokeWidth', 1.4),
                ),
                scene.cities.map((c) =>
                  chartPath
                    .key(`c-${c.name}`)
                    .prop('d', circlePath(c.x, c.y, c.r))
                    .prop('fill', nativeColor(c.color))
                    .prop('fillOpacity', c.dim ? 0.35 : 1),
                ),
                scene.hq === null
                  ? null
                  : chartPath
                      .key('hq')
                      .prop('d', circlePath(scene.hq.x, scene.hq.y, 3.5))
                      .prop('fill', '#ffffff'),
              ),
          ),
        h.view
          .style({
            flexDirection: 'row',
            justifyContent: 'flex-end',
            gap: 6,
            paddingHorizontal: nativeMetrics.spacing * 5,
          })
          .children(
            Button(h, {
              variant: 'outline',
              size: 'icon-sm',
              label: 'Zoom out',
              onPress: Message.Zoom({ dir: 'out' }),
            }).children(Icon(h, { icon: Minus, size: 14, color: theme.fg })),
            Button(h, {
              variant: 'outline',
              size: 'icon-sm',
              label: 'Zoom in',
              onPress: Message.Zoom({ dir: 'in' }),
            }).children(Icon(h, { icon: Plus, size: 14, color: theme.fg })),
            Button(h, {
              variant: 'outline',
              size: 'icon-sm',
              label: 'Show the whole globe',
              onPress: Message.Reset(),
            }).children(Icon(h, { icon: Maximize, size: 14, color: theme.fg })),
          ),
        h.view
          .style({
            paddingHorizontal: nativeMetrics.spacing * 5,
            paddingVertical: nativeMetrics.spacing * 4,
            gap: 12,
          })
          .children(
            h.view.style({ flexDirection: 'row', gap: 24 }).children(
              h.view.children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 13,
                    color: theme.fgMuted,
                  })
                  .children('Revenue today'),
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 22,
                    fontWeight: '600',
                    color: theme.fg,
                  })
                  .children(RollingNumber(h, { key: 'rg-revenue', text: usd(totals.revenue) })),
              ),
              h.view.children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 13,
                    color: theme.fgMuted,
                  })
                  .children('Payments'),
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 22,
                    fontWeight: '600',
                    color: theme.fg,
                  })
                  .children(RollingNumber(h, { key: 'rg-count', text: fmtInt(totals.count) })),
              ),
            ),
            top.map((r) =>
              Pressable(h, {
                onPress: Message.Select({ city: model.city === r.c.name ? '' : r.c.name }),
              })
                .key(r.c.name)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', r.c.name)
                .style({ paddingVertical: 6, gap: 4 })
                .children(
                  h.view
                    .style({ flexDirection: 'row', justifyContent: 'space-between', gap: 12 })
                    .children(
                      h.text
                        .style({
                          fontFamily: nativeMetrics.fontFamily,
                          fontSize: 14,
                          fontWeight: model.city === r.c.name ? '600' : '400',
                          color: theme.fg,
                        })
                        .children(r.c.name),
                      h.text
                        .style({
                          fontFamily: nativeMetrics.fontFamily,
                          fontSize: 14,
                          color: theme.fg,
                        })
                        .children(
                          RollingNumber(h, { key: `rg-top-${r.c.name}`, text: usd(r.revenue) }),
                        ),
                    ),
                  h.view.style({
                    height: 3,
                    width: `${(r.revenue / topMax) * 100}%`,
                    borderRadius: 9999,
                    backgroundColor: nativeColor(REGIONS[r.c.region].color),
                  }),
                ),
            ),
            h.text
              .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 13, color: theme.fgMuted })
              .children(status),
            h.view
              .style({ height: 56, flexDirection: 'row', alignItems: 'flex-end', gap: 2 })
              .children(
                hours.sums.map((sum, hr) =>
                  h.view.key(`bar-${hr}`).style({
                    flex: 1,
                    height: `${(sum / hourMax) * 100}%`,
                    borderTopLeftRadius: 3,
                    borderTopRightRadius: 3,
                    backgroundColor: nativeColor(REGIONS[hours.lead[hr] ?? 'europe'].color),
                    opacity: sum === 0 ? 0 : 0.92,
                  }),
                ),
              ),
            Slider(h, {
              key: 'revenue-globe-time',
              value: [Math.min(t, 1440)],
              min: 0,
              max: 1440,
              step: 10,
              onValueChange: (v) => Message.Seek({ to: v[0] ?? 0 }),
            }),
          ),
      );
  },
});

export function BlockRevenueGlobe<M>(h: ThemedH<M>, options: BlockRevenueGlobeOptions = {}) {
  const props = options.className === undefined ? {} : { className: options.className };
  return Control(h, { key: options.key, props });
}
