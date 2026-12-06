import {
  DATA_HUES,
  dotHue,
  mapNode,
  mapPercent,
  projects,
  rightText,
  teams,
} from '@repo/design-system/ui/block-semantic-zoom-data';
import { TEAM_FONT } from '@repo/design-system/ui/block-semantic-zoom-state';
import type { BlockSemanticZoomMessage as Message } from '@repo/design-system/ui/block-semantic-zoom-state';
import type { Html } from 'effect/ui/html';

export const svgAttrs = (attrs: Record<string, string | number>): Record<string, string> =>
  Object.fromEntries(Object.entries(attrs).map(([k, v]) => [k, String(v)]));

export function renderSemanticZoomSvgNodes(h: Html.H<typeof Message.Type>, selectedId: string) {
  const teamEls = teams.map((t) => {
    const hue = DATA_HUES[t.team] ?? DATA_HUES[0];
    const picked = t.id === selectedId;
    return h.g
      .key(t.id)
      .attr('data-node', t.id)
      .children(
        h.rect.attrs(
          svgAttrs({
            x: t.x,
            y: t.y,
            width: t.w,
            height: t.h,
            rx: 10,
            fill: `color-mix(in oklch, ${hue} 16%, var(--surface))`,
            stroke: picked ? 'var(--fg)' : `color-mix(in oklch, ${hue} 70%, var(--surface))`,
            'stroke-width': picked ? 2.5 : 1.5,
            'vector-effect': 'non-scaling-stroke',
          }),
        ),
        h.svgText
          .attrs(
            svgAttrs({
              x: t.x + 14,
              y: t.y + 26,
              'font-size': TEAM_FONT,
              'font-weight': 600,
              fill: 'var(--fg)',
              'data-lod': 'team',
              'pointer-events': 'none',
            }),
          )
          .children(t.name),
        h.svgText
          .attrs(
            svgAttrs({
              x: t.x + t.w - 14,
              y: t.y + 26,
              'text-anchor': 'end',
              'font-size': 15,
              fill: 'var(--fg-muted)',
              'data-lod': 'team',
              'pointer-events': 'none',
            }),
          )
          .children(`${mapPercent(t)}% done`),
      );
  });

  const projectEls = projects.map((p) => {
    const hue = DATA_HUES[p.team] ?? DATA_HUES[0];
    const picked = p.id === selectedId;
    const font = Math.min(10, 0.055 * p.w);
    return h.g
      .key(p.id)
      .attr('data-node', p.id)
      .children(
        h.rect.attrs(
          svgAttrs({
            x: p.x,
            y: p.y,
            width: p.w,
            height: p.h,
            rx: 6,
            fill: `color-mix(in oklch, ${hue} 10%, var(--surface))`,
            stroke: picked ? 'var(--fg)' : `color-mix(in oklch, ${hue} 55%, var(--surface))`,
            'stroke-width': picked ? 2 : 1,
            'vector-effect': 'non-scaling-stroke',
          }),
        ),
        h.svgText
          .attrs(
            svgAttrs({
              x: p.x + 0.06 * p.w,
              y: p.y + 12,
              'dominant-baseline': 'middle',
              'font-size': font,
              'font-weight': 600,
              fill: 'var(--fg)',
              'data-lod': 'proj',
              'data-u': font,
              'pointer-events': 'none',
            }),
          )
          .children(p.name),
        h.g
          .attrs(svgAttrs({ 'data-lod': 'proj', 'data-u': font, 'pointer-events': 'none' }))
          .children(
            h.rect.attrs(
              svgAttrs({
                x: p.x + 0.06 * p.w,
                y: p.y + 20,
                width: 0.88 * p.w,
                height: 2.5,
                rx: 1,
                fill: 'var(--press)',
              }),
            ),
            h.rect.attrs(
              svgAttrs({
                x: p.x + 0.06 * p.w,
                y: p.y + 20,
                width: 0.88 * p.w * (p.stats.done / p.stats.total),
                height: 2.5,
                rx: 1,
                fill: hue,
              }),
            ),
          ),
      );
  });

  const taskEls = projects.map((p) =>
    h.g
      .key(`rows-${p.id}`)
      .attrs(svgAttrs({ 'data-lod': 'tasks', 'data-u': p.w }))
      .children(
        ...p.children.map((id) => {
          const t = mapNode(id);
          const picked = id === selectedId;
          const status = t.task?.status ?? 'open';
          return h.g
            .key(id)
            .attr('data-node', id)
            .children(
              h.rect.attrs(
                svgAttrs({
                  x: t.x,
                  y: t.y,
                  width: t.w,
                  height: t.h,
                  rx: 0.25 * t.h,
                  fill: 'var(--surface)',
                  stroke: picked ? 'var(--fg)' : 'none',
                  'stroke-width': 2,
                  'vector-effect': 'non-scaling-stroke',
                }),
              ),
              h.circle.attrs(
                svgAttrs({
                  cx: t.x + t.h / 2,
                  cy: t.y + t.h / 2,
                  r: 0.18 * t.h,
                  fill: dotHue(status),
                  'pointer-events': 'none',
                }),
              ),
              h.svgText
                .attrs(
                  svgAttrs({
                    x: t.x + t.h,
                    y: t.y + t.h / 2,
                    'dominant-baseline': 'central',
                    'font-size': 0.42 * t.h,
                    fill: 'var(--fg)',
                    'pointer-events': 'none',
                  }),
                )
                .children(t.name),
              h.svgText
                .attrs(
                  svgAttrs({
                    x: t.x + t.w - 0.4 * t.h,
                    y: t.y + t.h / 2,
                    'dominant-baseline': 'central',
                    'text-anchor': 'end',
                    'font-size': 0.36 * t.h,
                    fill: 'var(--fg-muted)',
                    'pointer-events': 'none',
                  }),
                )
                .children(rightText(t)),
            );
        }),
      ),
  );

  return { teamEls, projectEls, taskEls };
}
