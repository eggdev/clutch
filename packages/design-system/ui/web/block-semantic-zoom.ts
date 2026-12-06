import {
  DATA_HUES,
  WORLD_H,
  WORLD_W,
  describeNode,
  mapNode,
  mapPercent,
  pathTo,
} from '@repo/design-system/ui/block-semantic-zoom-data';
import type { BlockSemanticZoomOptions } from '@repo/design-system/ui/block-semantic-zoom-options';
import {
  BlockSemanticZoomMessage as Message,
  blockSemanticZoomSpec,
  blockSemanticZoomState,
} from '@repo/design-system/ui/block-semantic-zoom-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { SemanticZoomCamera } from '@repo/design-system/ui/web/internal/block-semantic-zoom-camera';
import {
  renderSemanticZoomSvgNodes,
  svgAttrs,
} from '@repo/design-system/ui/web/internal/block-semantic-zoom-svg';
import { blockSemanticZoomWeb as web } from '@repo/design-system/ui/web/internal/block-semantic-zoom.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ChevronRight, Minus, Play, Plus, Square } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const TITLE = 'semantic-zoom-title';
const STATUS = 'semantic-zoom-status';

const Control = Html.component(blockSemanticZoomSpec).make({
  ...blockSemanticZoomState,
  view: (h, model) => {
    const info = describeNode(model.selected);
    const crumbs = pathTo(model.focus);
    const { teamEls, projectEls, taskEls } = renderSemanticZoomSvgNodes(h, model.selected);

    const crumbEls: Array<View.Content<typeof Message.Type>> = [];
    for (const [i, n] of crumbs.entries()) {
      const last = i === crumbs.length - 1;
      if (i > 0) {
        crumbEls.push(
          h.span
            .key(`sep-${n.id}`)
            .attr('aria-hidden', 'true')
            .class(css(web.crumbSep))
            .children(Icon(h, { icon: ChevronRight, size: 14 })),
        );
      }
      crumbEls.push(
        h.button
          .key(`crumb-${n.id}`)
          .attr('type', 'button')
          .attr('data-cmd', 'go')
          .attr('data-id', n.id)
          .attr('aria-current', last ? 'location' : undefined)
          .class(
            css(
              blockChrome.button,
              blockChromeWeb.buttonReset,
              blockChromeWeb.interactive,
              blockChromeWeb.hoverFill,
              web.crumbBtn,
              last && web.crumbBtnLast,
            ),
          )
          .on('click', Message.FlyInto({ id: n.id }))
          .children(n.name),
      );
    }

    const outline = (id: string): View.Content<typeof Message.Type> => {
      const n = mapNode(id);
      let label = n.name;
      if (n.kind === 'team') {
        label = `${n.name}, ${mapPercent(n)}% done`;
      } else if (n.kind === 'task' && n.task) {
        label = `${n.name}, ${n.task.status}`;
      }
      return h.li
        .key(id)
        .children(
          label,
          n.children.length > 0 ? h.ul.children(n.children.map(outline)) : undefined,
        );
    };

    const stat = (label: string, value: string | number) =>
      h.div
        .key(label)
        .class(css(web.statRow))
        .children(
          h.dt.class(css(web.statTerm)).children(label),
          h.dd.class(css(web.statDef, blockChromeWeb.tabular)).children(String(value)),
        );

    return h.section
      .attr('aria-labelledby', TITLE)
      .class(css(blockChrome.card, web.shell), h.props.className)
      .onMount(SemanticZoomCamera({}))
      .children(
        h.header.class(css(web.header)).children(
          h.div.children(
            h.h2
              .attr('id', TITLE)
              .class(css(blockChrome.title))
              .children('Fernhill at every scale'),
            h.p
              .class(css(blockChrome.subtitle))
              .children('5 teams, 17 projects and 83 tasks on one map.'),
          ),
          h.button
            .attr('type', 'button')
            .attr('data-cmd', model.touring ? 'stop' : 'tour')
            .class(
              css(
                blockChrome.button,
                blockChrome.h8,
                blockChrome.semibold,
                blockChrome.outline,
                blockChromeWeb.buttonReset,
                blockChromeWeb.interactive,
                blockChromeWeb.hoverFill,
              ),
            )
            .on('click', Message.ToggleTour())
            .children(
              Icon(h, { icon: model.touring ? Square : Play, size: 14 }),
              model.touring ? 'Stop tour' : 'Take the tour',
            ),
        ),
        h.nav
          .attr('aria-label', 'Map level')
          .class(css(web.breadcrumbs))
          .children(...crumbEls),
        h.div.class(css(web.grid)).children(
          h.div.class(css(web.mapCol)).children(
            h.div
              .attr('data-map', '')
              .attr('role', 'application')
              .attr('aria-roledescription', 'zoomable map')
              .attr(
                'aria-label',
                'Work map. Arrows move between boxes, Enter zooms in, Escape zooms out, plus and minus zoom, Home fits the company.',
              )
              .attr('tabindex', '0')
              .class(css(web.mapApp))
              .children(
                h.svg
                  .attrs(svgAttrs({ viewBox: `0 0 ${WORLD_W} ${WORLD_H}`, 'aria-hidden': 'true' }))
                  .class(css(web.mapSvg))
                  .children(
                    h.rect.attrs(
                      svgAttrs({
                        x: 0,
                        y: 0,
                        width: WORLD_W,
                        height: WORLD_H,
                        rx: 14,
                        fill: 'var(--press)',
                        'fill-opacity': 0.5,
                      }),
                    ),
                    ...teamEls,
                    ...projectEls,
                    ...taskEls,
                  ),
                h.div
                  .attr('data-zoom-controls', '')
                  .class(css(web.zoomControls))
                  .children(
                    h.button
                      .attr('type', 'button')
                      .attr('data-cmd', 'zoomOut')
                      .attr('aria-label', 'Zoom out')
                      .class(
                        css(
                          blockChrome.button,
                          blockChromeWeb.buttonReset,
                          blockChromeWeb.interactive,
                          blockChromeWeb.hoverFill,
                          web.zoomBtn,
                        ),
                      )
                      .children(Icon(h, { icon: Minus, size: 16 })),
                    h.span
                      .attr('data-zoom-label', '')
                      .attr('aria-hidden', 'true')
                      .class(css(web.zoomLabel, blockChromeWeb.tabular))
                      .children(model.zoom),
                    h.span
                      .attr('aria-live', 'polite')
                      .class(css(blockChromeWeb.srOnly))
                      .children(`Zoom ${model.zoom}`),
                    h.button
                      .attr('type', 'button')
                      .attr('data-cmd', 'zoomIn')
                      .attr('aria-label', 'Zoom in')
                      .class(
                        css(
                          blockChrome.button,
                          blockChromeWeb.buttonReset,
                          blockChromeWeb.interactive,
                          blockChromeWeb.hoverFill,
                          web.zoomBtn,
                        ),
                      )
                      .children(Icon(h, { icon: Plus, size: 16 })),
                  ),
              ),
            h.p
              .attr('id', STATUS)
              .attr('role', 'status')
              .class(css(web.statusLine))
              .children(info.status),
          ),
          h.div.class(css(web.panel)).children(
            h.div.children(
              h.h3.class(css(web.panelTitle)).children(info.name),
              h.p.class(css(web.panelLevel)).children(info.level),
            ),
            h.dl
              .class(css(web.statsDl))
              .children(
                stat('Open tasks', info.open),
                stat('Blocked', info.blocked),
                stat('Next due', info.nextDue),
              ),
            h.div.class(css(web.progressWrap)).children(
              h.div
                .class(css(web.progressHead))
                .children(h.span.children('Progress'), h.span.children(info.progress)),
              h.div
                .attr('role', 'progressbar')
                .attr('aria-label', 'Progress')
                .attr('aria-valuemin', '0')
                .attr('aria-valuemax', '100')
                .attr('aria-valuenow', String(info.percent))
                .class(css(web.progressTrack))
                .children(
                  h.div
                    .class(css(web.progressFill))
                    .style({ width: `${info.percent}%`, backgroundColor: DATA_HUES[0] }),
                ),
            ),
            h.div.class(css(web.peopleWrap)).children(
              h.span.class(css(web.statTerm)).children('People'),
              h.ul.class(css(web.peopleList)).children(
                info.people.map((p) =>
                  h.li
                    .key(p.initials)
                    .class(css(web.personBadge))
                    .children(
                      h.span.attr('aria-hidden', 'true').children(p.initials),
                      h.span.class(css(blockChromeWeb.srOnly)).children(p.name),
                    ),
                ),
              ),
            ),
          ),
        ),
        h.div
          .class(css(blockChromeWeb.srOnly))
          .children(
            h.p.children('Outline of the map'),
            h.ul.children(mapNode('root').children.map(outline)),
          ),
      );
  },
});

export function BlockSemanticZoom<M>(h: Html.H<M>, options: BlockSemanticZoomOptions = {}) {
  return Control(h, { key: options.key, props: { className: options.className } });
}
