import { figureIds, figures } from '@repo/design-system/ui/block-activity-terrain-data';
import type { BlockActivityTerrainOptions } from '@repo/design-system/ui/block-activity-terrain-options';
import {
  BlockActivityTerrainMessage as Message,
  blockActivityTerrainSpec,
  blockActivityTerrainState,
  blockActivityTerrainView,
  figureOf,
  modeOf,
} from '@repo/design-system/ui/block-activity-terrain-state';
import { statusDot } from '@repo/design-system/ui/block-colors';
import { HEAT_HEX } from '@repo/design-system/ui/block-terrain-scene';
import { blockActivityTerrain } from '@repo/design-system/ui/styles/block-activity-terrain';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { BlockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockActivityTerrainWeb as web } from '@repo/design-system/ui/web/internal/block-activity-terrain.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { terrainCanvas } from '@repo/design-system/ui/web/internal/block-terrain-mount';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowUp, Maximize, Minus, Plus } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const KEYS =
  'Arrows move the highlighted hour, Shift and arrows turn, plus and minus zoom, Enter flies in, Escape shows the whole week.';

const Control = Html.component(blockActivityTerrainSpec).make({
  ...blockActivityTerrainState,
  view: (h, model) => {
    const { figure, status, day, dayTotal, total, peak, delta, up, rows } =
      blockActivityTerrainView(model);
    const { view } = model;

    const square = (key: string, label: string, message: typeof Message.Type, icon: typeof Plus) =>
      h.button
        .key(key)
        .attrs({ type: 'button', 'aria-label': label })
        .class(
          css(
            blockChrome.button,
            blockChrome.outline,
            blockChrome.roundedLg,
            blockActivityTerrain.square,
            blockChromeWeb.interactive,
            blockChromeWeb.hoverFill,
          ),
        )
        .on('click', message)
        .children(Icon(h, { icon, size: 16 }));

    const stat = (id: string, last: boolean) =>
      h.div.key(id).class(css(blockActivityTerrain.stat, !last && blockActivityTerrain.statRule));
    const label = (text: string) =>
      h.span.class(css(blockActivityTerrain.statLabel)).children(text);
    const line = () => h.div.class(css(blockActivityTerrain.statLine));

    return h.section
      .attr('aria-labelledby', 'activity-terrain-title')
      .class(css(blockChrome.card), h.props.className)
      .children(
        h.header.class(css(blockActivityTerrain.top)).children(
          h.div
            .class(css(blockActivityTerrain.lead))
            .children(
              h.h2
                .attr('id', 'activity-terrain-title')
                .class(css(blockChrome.title))
                .children('When the clinics are busy'),
              h.p
                .class(css(blockChrome.subtitle))
                .children('Week of 26 October 2026, every Fernhill clinic, hour by hour.'),
            ),
          BlockRangePicker(h, {
            key: 'activity-terrain-view',
            label: 'View',
            options: [
              { value: 'terrain', label: 'Terrain' },
              { value: 'heatmap', label: 'Heatmap' },
            ],
            value: model.mode,
            onChange: (value) => {
              const mode = modeOf(value);
              return mode === undefined ? undefined : Message.SetMode({ mode });
            },
          }),
        ),
        h.div.class(css(blockActivityTerrain.controls)).children(
          BlockRangePicker(h, {
            key: 'activity-terrain-figure',
            label: 'Figure',
            options: figureIds.map((id) => ({ value: id, label: figures[id].label })),
            value: model.figure,
            onChange: (value) => {
              const next = figureOf(value);
              return next === undefined ? undefined : Message.SetFigure({ figure: next });
            },
          }),
          h.div
            .attr('aria-hidden', 'true')
            .class(css(blockActivityTerrain.legend))
            .children(
              'Fewer',
              HEAT_HEX.map((color) =>
                h.span
                  .key(`legend-${color}`)
                  .class(css(blockActivityTerrain.swatch))
                  .style({ background: color }),
              ),
              'More',
            ),
        ),
        h.div.class(css(blockActivityTerrain.stage)).children(
          h.canvas
            .attrs({
              role: 'application',
              tabindex: '0',
              'aria-label': `${figure.label} by day and hour. ${KEYS}`,
            })
            .class(css(web.canvas))
            .onMount(
              terrainCanvas({
                figure: model.figure,
                mode: model.mode,
                cell: model.cell,
                flown: model.flown,
                flat: model.flat,
                yaw: view.yaw,
                pitch: view.pitch,
                zoom: view.zoom,
                x: view.x,
                y: view.y,
              }),
            ),
          h.p
            .class(css(blockActivityTerrain.hint, web.hint))
            .children('Drag to turn, pinch to zoom, click a column to fly in.'),
          h.div
            .attrs({ role: 'group', 'aria-label': 'View' })
            .class(css(blockActivityTerrain.zoom))
            .children(
              square('zoom-out', 'Zoom out', Message.ZoomBy({ factor: 1 / 1.3 }), Minus),
              square('zoom-in', 'Zoom in', Message.ZoomBy({ factor: 1.3 }), Plus),
              square('fit', 'Show the whole week', Message.Reset(), Maximize),
            ),
        ),
        h.p.attr('role', 'status').class(css(blockActivityTerrain.status)).children(status),
        h.div.children(
          h.table
            .class(css(blockChromeWeb.srOnly))
            .children(
              h.caption.children(`${figure.label} by day, ${total} in total`),
              h.thead.children(
                h.tr.children(
                  h.th.attr('scope', 'col').children('Day'),
                  h.th.attr('scope', 'col').children('Total'),
                  h.th.attr('scope', 'col').children('Busiest hour'),
                ),
              ),
              h.tbody.children(
                rows.map((row) =>
                  h.tr
                    .key(row.name)
                    .children(
                      h.th.attr('scope', 'row').children(row.name),
                      h.td.children(row.total),
                      h.td.children(row.busiest),
                    ),
                ),
              ),
            ),
        ),
        h.div.class(css(blockActivityTerrain.stats)).children(
          stat('total', false).children(
            label(`${figure.label} this week`),
            line().children(
              h.span
                .class(css(blockActivityTerrain.big))
                .children(RollingNumber(h, { key: 'terrain-total', text: total })),
              h.span
                .class(css(blockActivityTerrain.delta, blockChromeWeb.tabular))
                .style({ color: up ? statusDot.good : statusDot.risk })
                .children(
                  Icon(h, { icon: ArrowUp, size: 12, className: css(!up && web.flipped) }),
                  h.span.class(css(blockChromeWeb.srOnly)).children(up ? 'Up' : 'Down'),
                  delta,
                ),
            ),
          ),
          stat('peak', false).children(
            label('Peak hour'),
            line().children(
              h.span
                .class(css(blockActivityTerrain.mid))
                .children(RollingNumber(h, { key: 'terrain-peak', text: peak })),
            ),
          ),
          stat('busiest', true).children(
            label('Busiest day'),
            line().children(
              h.span.class(css(blockActivityTerrain.mid)).children(day),
              h.span
                .class(css(blockActivityTerrain.statSub))
                .children(`${dayTotal} ${figure.noun}`),
            ),
          ),
        ),
      );
  },
});

/**
 * A week of hourly activity as a 3D terrain on a canvas. Drag to turn it,
 * pinch, use the wheel (with the canvas focused) or the buttons to zoom, click a
 * column to fly in to that hour, or flatten the terrain into a heatmap. The
 * table under the canvas is the plain-text version of the same numbers.
 */
export function BlockActivityTerrain<M>(h: Html.H<M>, options: BlockActivityTerrainOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      reduced:
        typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
    },
  });
}
