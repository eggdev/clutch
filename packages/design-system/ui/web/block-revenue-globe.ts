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
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { GlobeDrag } from '@repo/design-system/ui/web/internal/block-revenue-globe-parts';
import { blockRevenueGlobeWeb as web } from '@repo/design-system/ui/web/internal/block-revenue-globe.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Slider } from '@repo/design-system/ui/web/slider';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Maximize, Minus, Pause, Play, Plus, RotateCw } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const STAGE_W = 540;
const STAGE_H = 420;

const Control = Html.component(blockRevenueGlobeSpec).make({
  ...blockRevenueGlobeState,
  view: (h, model) => {
    const { t, totals, ranked, top, topMax, hours, hourMax, inReplay, status } =
      blockRevenueGlobeView(model);
    const scene = buildGlobeScene(model, STAGE_W, STAGE_H);
    const badgeColor = inReplay ? REGIONS.mea.color : REGIONS.americas.color;

    const cityButton = (
      r: (typeof ranked)[number],
      children: ReadonlyArray<View.Content<typeof Message.Type>>,
    ) =>
      h.button
        .attr('type', 'button')
        .attr('aria-pressed', model.city === r.c.name ? 'true' : 'false')
        .class(css(web.cityBtn))
        .on('click', Message.Select({ city: model.city === r.c.name ? '' : r.c.name }))
        .children(children);

    return h.section
      .attr('aria-labelledby', 'revenue-globe-title')
      .class(css(blockChrome.card), h.props.className)
      .children(
        h.header.class(css(web.header)).children(
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2
                .attr('id', 'revenue-globe-title')
                .class(css(blockChrome.title))
                .children('Payments arriving in Larkfield'),
              h.p
                .class(css(blockChrome.subtitle))
                .children('22 cities settle to one head office. Wednesday 11 November.'),
            ),
          h.div.class(css(web.headerControls)).children(
            h.span
              .class(css(web.liveBadge))
              .style({
                backgroundColor: `color-mix(in oklch, ${badgeColor} 16%, transparent)`,
                color: badgeColor,
              })
              .children(
                h.span.attr('aria-hidden', 'true').class(css(web.liveDot)),
                inReplay ? 'Replay' : 'Live',
              ),
            h.span
              .class(css(web.clockText, blockChromeWeb.tabular))
              .children(RollingNumber(h, { key: 'rg-clock', text: clock(t) })),
            Button(h, {
              variant: 'outline',
              size: 'sm',
              onPress: Message.Replay(),
            })
              .attr('aria-label', 'Replay today')
              .children(Icon(h, { icon: RotateCw, size: 16 }), 'Replay today'),
            Button(h, {
              variant: 'outline',
              size: 'icon-sm',
              onPress: Message.ToggleSpin(),
            })
              .attr('aria-label', model.spin ? 'Pause rotation' : 'Resume rotation')
              .attr('aria-pressed', model.spin ? 'false' : 'true')
              .children(Icon(h, { icon: model.spin ? Pause : Play, size: 16 })),
          ),
        ),
        h.div.class(css(web.mainGrid)).children(
          h.div.class(css(web.stageWrap)).children(
            h.svg
              .attrs({
                viewBox: `0 0 ${STAGE_W} ${STAGE_H}`,
                tabindex: '0',
                role: 'img',
                'aria-label':
                  'Globe of payments to Larkfield. Arrows spin it, Escape clears the chosen city.',
                class: css(web.stageSvg),
              })
              .onMount(GlobeDrag({}))
              .on(
                'keydown',
                ({ key, shift }: { readonly key: string; readonly shift: boolean }) => {
                  const step = shift ? 0.28 : 0.14;
                  if (key === 'Escape') {
                    return Message.Select({ city: '' });
                  }
                  if (key === 'ArrowLeft') {
                    return Message.Turned({ dyaw: -step, dpitch: 0 });
                  }
                  if (key === 'ArrowRight') {
                    return Message.Turned({ dyaw: step, dpitch: 0 });
                  }
                  if (key === 'ArrowUp') {
                    return Message.Turned({ dyaw: 0, dpitch: step * 0.7 });
                  }
                  if (key === 'ArrowDown') {
                    return Message.Turned({ dyaw: 0, dpitch: -step * 0.7 });
                  }
                  if (key === '+' || key === '=') {
                    return Message.Zoom({ dir: 'in' });
                  }
                  return key === '-' ? Message.Zoom({ dir: 'out' }) : undefined;
                },
                { preventDefault: false },
              )
              .children(
                h.circle.attrs({
                  cx: String(scene.cx),
                  cy: String(scene.cy),
                  r: String(scene.radius),
                  fill: 'rgb(22,29,39)',
                  stroke: 'rgba(150,180,230,0.18)',
                  'stroke-width': '1',
                }),
                scene.dots.map((d, i) =>
                  h.path.key(`d-${i}`).attrs({
                    d: circlePath(d.x, d.y, 1.2),
                    fill: `rgba(196,206,222,${d.alpha})`,
                  }),
                ),
                scene.arcs.map((a, i) =>
                  h.path.key(`a-${i}`).attrs({
                    d: a.d,
                    fill: 'none',
                    stroke: a.color,
                    'stroke-width': '1.5',
                    'stroke-opacity': '0.85',
                  }),
                ),
                scene.cities.map((c) =>
                  h.g.key(`c-${c.name}`).children(
                    h.path
                      .attrs({
                        d: circlePath(c.x, c.y, c.r),
                        fill: c.color,
                        'fill-opacity': c.dim ? '0.35' : '1',
                      })
                      .on('click', Message.Select({ city: model.city === c.name ? '' : c.name })),
                    c.chosen
                      ? h.circle.attrs({
                          cx: String(c.x),
                          cy: String(c.y),
                          r: String(c.r + 3.5),
                          fill: 'none',
                          stroke: 'var(--fg)',
                          'stroke-width': '2',
                        })
                      : null,
                  ),
                ),
                scene.hq === null
                  ? null
                  : h.g.key('hq').children(
                      h.circle.attrs({
                        cx: String(scene.hq.x),
                        cy: String(scene.hq.y),
                        r: '6',
                        fill: 'none',
                        stroke: '#ffffff',
                        'stroke-width': '2',
                      }),
                      h.path.attrs({
                        d: circlePath(scene.hq.x, scene.hq.y, 2.2),
                        fill: '#ffffff',
                      }),
                    ),
              ),
            h.p.class(css(web.stageHint)).children('Drag to turn, click a city to look at it.'),
            h.div.class(css(web.zoomGroup)).children(
              Button(h, {
                variant: 'outline',
                size: 'icon-sm',
                onPress: Message.Zoom({ dir: 'out' }),
              })
                .attr('aria-label', 'Zoom out')
                .children(Icon(h, { icon: Minus, size: 16 })),
              Button(h, {
                variant: 'outline',
                size: 'icon-sm',
                onPress: Message.Zoom({ dir: 'in' }),
              })
                .attr('aria-label', 'Zoom in')
                .children(Icon(h, { icon: Plus, size: 16 })),
              Button(h, { variant: 'outline', size: 'icon-sm', onPress: Message.Reset() })
                .attr('aria-label', 'Show the whole globe')
                .children(Icon(h, { icon: Maximize, size: 16 })),
            ),
          ),
          h.div.class(css(web.sidebar)).children(
            h.div
              .class(css(web.kpisRow))
              .children(
                h.div.children(
                  h.p.class(css(web.kpiLabel)).children('Revenue today'),
                  h.p
                    .class(css(web.kpiValue, blockChromeWeb.tabular))
                    .children(RollingNumber(h, { key: 'rg-revenue', text: usd(totals.revenue) })),
                ),
                h.div.children(
                  h.p.class(css(web.kpiLabel)).children('Payments'),
                  h.p
                    .class(css(web.kpiValue, blockChromeWeb.tabular))
                    .children(RollingNumber(h, { key: 'rg-count', text: fmtInt(totals.count) })),
                ),
              ),
            h.ul
              .class(css(web.topList))
              .attr('aria-label', 'Top six cities by revenue')
              .children(
                top.map((r) =>
                  h.li.key(r.c.name).children(
                    cityButton(r, [
                      h.span
                        .class(css(web.cityRow))
                        .children(
                          h.span
                            .class(
                              css(
                                blockChromeWeb.truncate,
                                model.city === r.c.name && web.cityNameActive,
                              ),
                            )
                            .children(r.c.name),
                          h.span
                            .class(css(blockChromeWeb.tabular))
                            .children(
                              RollingNumber(h, { key: `rg-top-${r.c.name}`, text: usd(r.revenue) }),
                            ),
                        ),
                      h.span
                        .attr('aria-hidden', 'true')
                        .class(css(web.cityBar))
                        .style({
                          width: `${(r.revenue / topMax) * 100}%`,
                          backgroundColor: REGIONS[r.c.region].color,
                        }),
                    ]),
                  ),
                ),
              ),
            h.details.children(
              h.summary.class(css(web.allSummary)).children('All 22 cities'),
              h.ul
                .class(css(web.allList))
                .children(
                  ranked.map((r) =>
                    h.li
                      .key(`all-${r.c.name}`)
                      .children(
                        cityButton(r, [
                          h.span
                            .class(css(web.allRow))
                            .children(
                              h.span
                                .class(css(model.city === r.c.name && web.cityNameActive))
                                .children(r.c.name),
                              h.span
                                .class(css(blockChromeWeb.tabular))
                                .children(`${usd(r.revenue)}, ${r.count}`),
                            ),
                        ]),
                      ),
                  ),
                ),
            ),
          ),
        ),
        h.p.attr('role', 'status').class(css(web.statusLine)).children(status),
        h.div.class(css(web.timelinePad)).children(
          h.div.class(css(web.timelineBox)).children(
            h.div
              .class(css(web.barsRow))
              .attr('aria-hidden', 'true')
              .children(
                hours.sums.map((sum, hr) =>
                  h.div
                    .key(`bar-${hr}`)
                    .class(css(web.hourBar))
                    .style({
                      height: `${(sum / hourMax) * 100}%`,
                      backgroundColor: REGIONS[hours.lead[hr] ?? 'europe'].color,
                      opacity: sum === 0 ? '0' : '0.92',
                    }),
                ),
              ),
            h.div
              .class(css(web.cursorLine))
              .attr('aria-hidden', 'true')
              .style({ left: `${(t / 1440) * 100}%` }),
            Slider(h, {
              key: 'revenue-globe-time',
              className: css(web.sliderOverlay) ?? '',
              value: [Math.min(t, 1440)],
              min: 0,
              max: 1440,
              step: 10,
              onValueChange: (v) => Message.Seek({ to: v[0] ?? 0 }),
            }),
          ),
          h.div
            .class(css(web.axisLabels, blockChromeWeb.tabular))
            .attr('aria-hidden', 'true')
            .children(
              [0, 6, 12, 18, 24].map((hr) =>
                h.span
                  .key(`lbl-${hr}`)
                  .class(css(web.axisTick, hr === 24 ? web.axisEnd : hr > 0 && web.axisMid))
                  .style({ left: `${(hr / 24) * 100}%` })
                  .children(`${String(hr).padStart(2, '0')}:00`),
              ),
            ),
        ),
      );
  },
});

export function BlockRevenueGlobe<M>(h: Html.H<M>, options: BlockRevenueGlobeOptions = {}) {
  const props = options.className === undefined ? {} : { className: options.className };
  return Control(h, { key: options.key, props });
}
