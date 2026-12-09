import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { slotAt } from '@repo/design-system/ui/block-analytics';
import type { BlockSemanticZoomOptions } from '@repo/design-system/ui/block-semantic-zoom-options';
import {
  BlockSemanticZoomMessage as Message,
  STEP,
  blockSemanticZoomEmit,
  blockSemanticZoomProps,
  blockSemanticZoomSpec,
  blockSemanticZoomState,
  blockSemanticZoomView,
} from '@repo/design-system/ui/block-semantic-zoom-state';
import { ASPECT, WORLD_H, WORLD_W } from '@repo/design-system/ui/block-semantic-zoom-world';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Icon } from '@repo/design-system/ui/native/icon';
import { StatusBody } from '@repo/design-system/ui/native/internal/block-analytics';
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
    const p = h.props;
    const v = blockSemanticZoomView(p);
    const { labels: words } = v;
    const w = v.world;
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
    const teamFill = (team: number) => slots[slotAt(team) - 1] ?? theme.data1Fill;
    const info = v.describe(model.selected);
    const crumbs = w.pathTo(model.focus);
    const bbW = 320;
    const bbH = Math.round(bbW * ASPECT);

    const teamPaths = w.teams.map((t) => {
      const hue = teamFill(t.team);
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

    const projectPaths = w.projects.map((proj) => {
      const hue = teamFill(proj.team);
      const picked = proj.id === model.selected;
      return path
        .key(proj.id)
        .prop('d', rectD(proj.x, proj.y, proj.w, proj.h))
        .prop('fill', hue)
        .prop('fillOpacity', 0.1)
        .prop('stroke', picked ? theme.fg : hue)
        .prop('strokeOpacity', picked ? 1 : 0.55)
        .prop('strokeWidth', picked ? 2 : 1);
    });

    const teamLabels = w.teams.map((t) =>
      chartText(t.x + 14, t.y + 26, t.name, theme.fg, 'start', 19, '600').key(`lbl-${t.id}`),
    );

    const { children } = w.mapNode(model.focus);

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

    const lead = h.view
      .style(chrome.headerLead.view)
      .children(
        h.text.prop('accessibilityRole', 'header').style(chrome.title.text).children(p.title),
        p.subtitle !== '' && h.text.style(chrome.subtitle.text).children(p.subtitle),
      );
    if (p.status !== 'ready' || v.isEmpty) {
      return h.view
        .key('semantic-zoom')
        .prop('accessibilityLabel', p.title)
        .prop('accessibilityState', { busy: p.status === 'loading' })
        .style(chrome.card.view)
        .children(
          h.view.style(chrome.header.view).children(lead),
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
      .key('semantic-zoom')
      .prop('accessibilityLabel', p.title)
      .style(chrome.card.view)
      .children(
        h.view.style({ ...chrome.header.view, flexWrap: 'wrap' }).children(
          lead,
          Pressable(h, {
            onPress: Message.ToggleTour(),
            props: { pressedStyle: { opacity: 0.85 } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', model.touring ? words.stopTour : words.tour)
            .style({ ...chrome.button.view, ...chrome.h8.view, ...chrome.outline.view })
            .children(
              Icon(h, { icon: model.touring ? Square : Play, size: 14, color: theme.fg }),
              h.text
                .style({
                  ...chrome.button.text,
                  ...chrome.semibold.text,
                  ...chrome.outline.text,
                })
                .children(model.touring ? words.stopTour : words.tour),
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
                    .prop('accessibilityLabel', words.zoomOut)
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
                    .prop('accessibilityLabel', words.zoomIn)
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
                  const cn = w.mapNode(cid);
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
            stat(words.openTasksLabel, info.open),
            stat(words.blocked, info.blocked),
            stat(words.nextDue, info.nextDue),
            stat(words.progressLabel, info.progress),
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
                  backgroundColor: theme.data1Fill,
                }),
              ),
          ),
        ),
      );
  },
});

/**
 * A company's work as a map that shows more as you zoom: teams, then
 * projects, then tasks. Tap an item to zoom into it.
 */
export function BlockSemanticZoom<M>(h: ThemedH<M>, options: BlockSemanticZoomOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: blockSemanticZoomProps(options),
    onEmit: blockSemanticZoomEmit(options),
  });
}
