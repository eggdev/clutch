import { Pan, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { circlePath } from '@repo/design-system/ui/block-revenue-globe-geo';
import type { BlockRevenueGlobeOptions } from '@repo/design-system/ui/block-revenue-globe-options';
import {
  BlockRevenueGlobeMessage as Message,
  blockRevenueGlobeSpec,
  blockRevenueGlobeState,
  blockRevenueGlobeEmit,
  blockRevenueGlobeProps,
  blockRevenueGlobeView,
  buildGlobeScene,
} from '@repo/design-system/ui/block-revenue-globe-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { StatusBody } from '@repo/design-system/ui/native/internal/block-analytics';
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
    const p = h.props;
    const v = blockRevenueGlobeView(p, model);
    const { labels: words, t, totals, top, topMax, hours, hourMax, inReplay, status } = v;
    const { clock, fmtMoney, fmtCount } = v;
    const scene = buildGlobeScene(p, model, STAGE_W, STAGE_H);
    const badgeColor = inReplay ? theme.warningFg : theme.successFg;
    const slots = [
      theme.data1Fill,
      theme.data2Fill,
      theme.data3Fill,
      theme.data4Fill,
      theme.data5Fill,
      theme.data6Fill,
      theme.data7Fill,
      theme.data8Fill,
      theme.data9Fill,
    ];
    const slotFill = (slot: number) => slots[slot - 1] ?? theme.data1Fill;

    const header = h.view
      .style(chrome.header.view)
      .children(
        h.view
          .style(chrome.headerLead.view)
          .children(
            h.text.prop('accessibilityRole', 'header').style(chrome.title.text).children(p.title),
            p.subtitle !== '' && h.text.style(chrome.subtitle.text).children(p.subtitle),
          ),
      );
    if (p.status !== 'ready' || v.isEmpty) {
      return h.view
        .prop('accessibilityLabel', p.title)
        .prop('accessibilityState', { busy: p.status === 'loading' })
        .style(chrome.card.view)
        .children(
          header,
          StatusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry ? Message.Retried() : undefined,
            empty: p.empty,
            isEmpty: v.isEmpty,
            labels: words,
            rows: 6,
            ready: () => null,
          }),
        );
    }

    return h.view
      .prop('accessible', false)
      .prop('accessibilityLabel', p.title)
      .style(chrome.card.view)
      .children(
        header,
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
                  .children(inReplay ? words.replay : words.live),
              ),
            h.text
              .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 14, color: theme.fg })
              .children(RollingNumber(h, { key: 'rg-clock', text: clock(t) })),
            Button(h, {
              variant: 'outline',
              size: 'sm',
              label: words.replayToday,
              onPress: Message.Replay(),
            }).children(Icon(h, { icon: RotateCw, size: 14, color: theme.fg })),
            Button(h, {
              variant: 'outline',
              size: 'icon-sm',
              label: model.spin ? words.pause : words.resume,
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
                  .prop('fill', theme.surfaceRaised)
                  .prop('stroke', theme.line)
                  .prop('strokeWidth', 1),
                scene.dots.map((d, i) =>
                  chartPath
                    .key(`d-${i}`)
                    .prop('d', circlePath(d.x, d.y, 1.1))
                    .prop('fill', theme.fgMuted)
                    .prop('fillOpacity', d.alpha),
                ),
                scene.arcs.map((a, i) =>
                  chartPath
                    .key(`a-${i}`)
                    .prop('d', a.d)
                    .prop('fill', 'none')
                    .prop('stroke', slotFill(a.slot))
                    .prop('strokeWidth', 1.4),
                ),
                scene.cities.map((c) =>
                  chartPath
                    .key(`c-${c.id}`)
                    .prop('d', circlePath(c.x, c.y, c.r))
                    .prop('fill', slotFill(c.slot))
                    .prop('fillOpacity', c.dim ? 0.35 : 1),
                ),
                scene.hq === null
                  ? null
                  : chartPath
                      .key('hq')
                      .prop('d', circlePath(scene.hq.x, scene.hq.y, 3.5))
                      .prop('fill', theme.fg),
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
              label: words.zoomOut,
              onPress: Message.Zoom({ dir: 'out' }),
            }).children(Icon(h, { icon: Minus, size: 14, color: theme.fg })),
            Button(h, {
              variant: 'outline',
              size: 'icon-sm',
              label: words.zoomIn,
              onPress: Message.Zoom({ dir: 'in' }),
            }).children(Icon(h, { icon: Plus, size: 14, color: theme.fg })),
            Button(h, {
              variant: 'outline',
              size: 'icon-sm',
              label: words.fit,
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
                  .children(words.revenue),
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 22,
                    fontWeight: '600',
                    color: theme.fg,
                  })
                  .children(
                    RollingNumber(h, { key: 'rg-revenue', text: fmtMoney(totals.revenue) }),
                  ),
              ),
              h.view.children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 13,
                    color: theme.fgMuted,
                  })
                  .children(words.payments),
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 22,
                    fontWeight: '600',
                    color: theme.fg,
                  })
                  .children(RollingNumber(h, { key: 'rg-count', text: fmtCount(totals.count) })),
              ),
            ),
            top.map((r) =>
              Pressable(h, {
                onPress: Message.Select({ city: model.city === r.c.id ? '' : r.c.id }),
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
                          fontWeight: model.city === r.c.id ? '600' : '400',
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
                          RollingNumber(h, { key: `rg-top-${r.c.id}`, text: fmtMoney(r.revenue) }),
                        ),
                    ),
                  h.view.style({
                    height: 3,
                    width: `${(r.revenue / topMax) * 100}%`,
                    borderRadius: 9999,
                    backgroundColor: slotFill(v.slotOf(r.c.region)),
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
                    backgroundColor: slotFill(v.slotOf(hours.lead[hr] ?? '')),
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
              onValueChange: (to) => Message.Seek({ to: to[0] ?? 0 }),
            }),
          ),
      );
  },
});

/**
 * A day of payments arriving at a head office on a turning globe, with the
 * running total, the top cities and revenue by hour. Replay walks the day.
 */
export function BlockRevenueGlobe<M>(h: ThemedH<M>, options: BlockRevenueGlobeOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: blockRevenueGlobeProps(options),
    onEmit: blockRevenueGlobeEmit(options),
  });
}
