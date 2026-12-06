import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  ASPECT,
  DATA_HUES,
  WORLD_H,
  WORLD_W,
  describeNode,
  mapNode,
  pathTo,
  projects,
  teams,
} from '@repo/design-system/ui/block-semantic-zoom-data';
import type { BlockSemanticZoomOptions } from '@repo/design-system/ui/block-semantic-zoom-options';
import {
  BlockSemanticZoomMessage as Message,
  STEP,
  blockSemanticZoomSpec,
  blockSemanticZoomState,
} from '@repo/design-system/ui/block-semantic-zoom-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import {
  chartPath as path,
  chartSurface as surface,
  chartText,
} from '@repo/design-system/ui/native/internal/chart-svg';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronRight, Minus, Play, Plus, Square } from 'lucide';

const sp = nativeMetrics.spacing;

const rectD = (x: number, y: number, w: number, h: number) => `M${x},${y}H${x + w}V${y + h}H${x}Z`;

const Control = Native.component({ ...blockSemanticZoomSpec, reads: nativeThemeReads }).make({
  ...blockSemanticZoomState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const info = describeNode(model.selected);
    const crumbs = pathTo(model.focus);
    const bbW = 320;
    const bbH = Math.round(bbW * ASPECT);

    const teamPaths = teams.map((t) => {
      const hue = nativeColor(DATA_HUES[t.team] ?? DATA_HUES[0]);
      const picked = t.id === model.selected;
      return path
        .key(t.id)
        .prop('d', rectD(t.x, t.y, t.w, t.h))
        .prop('fill', hue)
        .prop('fillOpacity', 0.16)
        .prop('stroke', picked ? theme.fg : hue)
        .prop('strokeOpacity', picked ? 1 : 0.7)
        .prop('strokeWidth', picked ? 2.5 : 1.5);
    });

    const projectPaths = projects.map((p) => {
      const hue = nativeColor(DATA_HUES[p.team] ?? DATA_HUES[0]);
      const picked = p.id === model.selected;
      return path
        .key(p.id)
        .prop('d', rectD(p.x, p.y, p.w, p.h))
        .prop('fill', hue)
        .prop('fillOpacity', 0.1)
        .prop('stroke', picked ? theme.fg : hue)
        .prop('strokeOpacity', picked ? 1 : 0.55)
        .prop('strokeWidth', picked ? 2 : 1);
    });

    const teamLabels = teams.map((t) =>
      chartText(t.x + 14, t.y + 26, t.name, theme.fg, 'start', 19, '600').key(`lbl-${t.id}`),
    );

    const { children } = mapNode(model.focus);

    const stat = (label: string, value: string | number) =>
      h.view
        .key(label)
        .style({
          flexDirection: 'row',
          alignItems: 'baseline',
          justifyContent: 'space-between',
        })
        .children(
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: sp * 3.5,
              color: theme.fgMuted,
            })
            .children(label),
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: sp * 3.5,
              fontWeight: '600',
              color: theme.fg,
              fontVariant: ['tabular-nums'],
            })
            .children(String(value)),
        );

    return h.view
      .key('semantic-zoom')
      .prop('accessibilityLabel', 'Fernhill at every scale')
      .style(chrome.card.view)
      .children(
        h.view.style({ ...chrome.header.view, flexWrap: 'wrap' }).children(
          h.view
            .style(chrome.headerLead.view)
            .children(
              h.text
                .prop('accessibilityRole', 'header')
                .style(chrome.title.text)
                .children('Fernhill at every scale'),
              h.text
                .style(chrome.subtitle.text)
                .children('5 teams, 17 projects and 83 tasks on one map.'),
            ),
          Pressable(h, {
            onPress: Message.ToggleTour(),
            props: { pressedStyle: { opacity: 0.85 } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', model.touring ? 'Stop tour' : 'Take the tour')
            .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.outline.view })
            .children(
              Icon(h, { icon: model.touring ? Square : Play, size: 14, color: theme.fg }),
              h.text
                .style({
                  ...chrome.button.text,
                  ...chrome.semibold.text,
                  ...chrome.outline.text,
                })
                .children(model.touring ? 'Stop tour' : 'Take the tour'),
            ),
        ),
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: sp * 1,
            paddingHorizontal: sp * 4,
            paddingTop: sp * 3,
          })
          .children(
            crumbs.flatMap((n, i) => {
              const last = i === crumbs.length - 1;
              return [
                ...(i > 0
                  ? [
                      Icon(h, { icon: ChevronRight, size: 14, color: theme.fgMuted }).key(
                        `sep-${n.id}`,
                      ),
                    ]
                  : []),
                Pressable(h, {
                  onPress: Message.FlyInto({ id: n.id }),
                  props: { pressedStyle: { opacity: 0.85 } },
                })
                  .key(`crumb-${n.id}`)
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', n.name)
                  .style({ paddingHorizontal: sp * 2, paddingVertical: sp * 1 })
                  .children(
                    h.text
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: sp * 3.5,
                        fontWeight: '500',
                        color: last ? theme.fg : theme.fgMuted,
                      })
                      .children(n.name),
                  ),
              ];
            }),
          ),
        h.view.style({ padding: sp * 4, gap: sp * 4 }).children(
          h.view
            .style({
              borderRadius: sp * 3,
              overflow: 'hidden',
              backgroundColor: theme.press,
              alignItems: 'center',
              position: 'relative',
            })
            .children(
              surface
                .style({ width: bbW, height: bbH })
                .prop('minX', model.camX)
                .prop('minY', model.camY)
                .prop('vbWidth', model.camW)
                .prop('vbHeight', model.camW * ASPECT)
                .prop('bbWidth', bbW)
                .prop('bbHeight', bbH)
                .children(
                  path
                    .key('world-bg')
                    .prop('d', rectD(0, 0, WORLD_W, WORLD_H))
                    .prop('fill', theme.press)
                    .prop('fillOpacity', 0.5),
                  ...teamPaths,
                  ...projectPaths,
                  ...teamLabels,
                ),
              h.view
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: sp * 1,
                  padding: sp * 1,
                  marginBottom: sp * 2,
                  borderRadius: nativeMetrics.radiusPill,
                  borderWidth: 1,
                  borderStyle: 'solid',
                  borderColor: theme.line,
                  backgroundColor: theme.surfaceRaised,
                })
                .children(
                  Pressable(h, {
                    onPress: Message.ZoomBy({ factor: 1 / STEP }),
                    props: { pressedStyle: { opacity: 0.85 } },
                  })
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', 'Zoom out')
                    .style({
                      width: sp * 7,
                      height: sp * 7,
                      alignItems: 'center',
                      justifyContent: 'center',
                    })
                    .children(Icon(h, { icon: Minus, size: 16, color: theme.fg })),
                  h.text
                    .style({
                      minWidth: sp * 10,
                      textAlign: 'center',
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: sp * 3,
                      color: theme.fg,
                      fontVariant: ['tabular-nums'],
                    })
                    .children(model.zoom),
                  Pressable(h, {
                    onPress: Message.ZoomBy({ factor: STEP }),
                    props: { pressedStyle: { opacity: 0.85 } },
                  })
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', 'Zoom in')
                    .style({
                      width: sp * 7,
                      height: sp * 7,
                      alignItems: 'center',
                      justifyContent: 'center',
                    })
                    .children(Icon(h, { icon: Plus, size: 16, color: theme.fg })),
                ),
            ),
          children.length > 0
            ? h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: sp * 1.5 }).children(
                children.map((cid) => {
                  const cn = mapNode(cid);
                  return Pressable(h, {
                    onPress: Message.FlyInto({ id: cid }),
                    props: { pressedStyle: { opacity: 0.85 } },
                  })
                    .key(`focus-${cid}`)
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', cn.name)
                    .style({
                      paddingHorizontal: sp * 2.5,
                      paddingVertical: sp * 1,
                      borderRadius: nativeMetrics.radiusPill,
                      borderWidth: 1,
                      borderStyle: 'solid',
                      borderColor: theme.line,
                      backgroundColor: cid === model.selected ? theme.press : 'transparent',
                    })
                    .children(
                      h.text
                        .style({
                          fontFamily: nativeMetrics.fontFamily,
                          fontSize: sp * 3,
                          color: theme.fg,
                        })
                        .children(cn.name),
                    );
                }),
              )
            : null,
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: sp * 3.5,
              color: theme.fgMuted,
            })
            .children(info.status),
          h.view.style({ gap: sp * 3 }).children(
            h.view.children(
              h.text
                .prop('accessibilityRole', 'header')
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: sp * 4,
                  fontWeight: '600',
                  color: theme.fg,
                })
                .children(info.name),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: sp * 3,
                  color: theme.fgMuted,
                })
                .children(info.level),
            ),
            stat('Open tasks', info.open),
            stat('Blocked', info.blocked),
            stat('Next due', info.nextDue),
            stat('Progress', info.progress),
            h.view
              .style({
                height: sp * 1.5,
                borderRadius: nativeMetrics.radiusPill,
                backgroundColor: theme.press,
                overflow: 'hidden',
              })
              .children(
                h.view.style({
                  height: '100%',
                  width: `${info.percent}%`,
                  backgroundColor: nativeColor(DATA_HUES[0]),
                }),
              ),
          ),
        ),
      );
  },
});

export function BlockSemanticZoom<M>(h: ThemedH<M>, options: BlockSemanticZoomOptions = {}) {
  return Control(h, { key: options.key, props: { className: options.className } });
}
