import { chartFrames } from '@repo/design-system/ui/chart-motion';
import type { RadarChartOptions } from '@repo/design-system/ui/chart-options';
import {
  radarBehavior,
  radarChartGeometry,
  radarSpec,
  RadarMessage,
} from '@repo/design-system/ui/radar-chart';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@repo/design-system/ui/web/card';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Html } from 'effect/ui/html';
import { ArrowDownFromLine, ArrowUpFromLine } from 'lucide';

function discardMessage<Message>(_message: Message): undefined {
  return undefined;
}

const Chart = Html.component(radarSpec).make({
  ...radarBehavior,
  subscriptions: ({ model }) => [
    model.elapsed < 1900 && chartFrames((elapsed) => RadarMessage.Frame({ elapsed })),
  ],
  view: (h, _model) => {
    const scene = radarChartGeometry(h.props.name, {
      ...(h.props.width === undefined ? {} : { width: h.props.width }),
      ...(h.props.height === undefined ? {} : { height: h.props.height }),
      ...(h.props.data === undefined ? {} : { data: h.props.data }),
    });
    const icons = scene.legend;
    const gridFill =
      h.props.name === 'chart-radar-grid-fill' || h.props.name === 'chart-radar-grid-circle-fill';
    return Card(h).children(
      CardHeader(h).children(
        CardTitle(h).children(scene.title),
        CardDescription(h).children('Showing total visitors for the last 6 months'),
      ),
      CardContent(h).children(
        h.div
          .style({
            position: 'relative',
            width: '250px',
            maxWidth: '100%',
            aspectRatio: '1',
            marginInline: 'auto',
          })
          .children(
            h.svg
              .style({ display: 'block', width: '100%', height: '100%', overflow: 'visible' })
              .attrs({
                viewBox: `0 0 ${scene.width} ${scene.height}`,
                role: 'img',
                'aria-label': scene.title,
              })
              .children(
                scene.grids.map((grid, i) =>
                  grid.type === 'circle'
                    ? h.circle.key(`grid-${i}`).attrs({
                        cx: String(scene.cx),
                        cy: String(scene.cy),
                        r: String(grid.radius),
                        fill: gridFill ? scene.series[0]?.color : 'none',
                        'fill-opacity': gridFill ? '0.2' : undefined,
                        stroke: 'var(--line)',
                        'stroke-width': '1',
                      })
                    : h.path.key(`grid-${i}`).attrs({
                        d: grid.path,
                        fill: gridFill ? scene.series[0]?.color : 'none',
                        'fill-opacity': gridFill ? '0.2' : undefined,
                        stroke: 'var(--line)',
                        'stroke-width': '1',
                      }),
                ),
                scene.radialLines.map((line, i) =>
                  h.line.key(`axis-${i}`).attrs({
                    x1: String(line.x1),
                    y1: String(line.y1),
                    x2: String(line.x2),
                    y2: String(line.y2),
                    stroke: 'var(--line)',
                    'stroke-width': '1',
                  }),
                ),
                scene.radiusAxis &&
                  h.line.attrs({
                    x1: String(scene.radiusAxis.x1),
                    y1: String(scene.radiusAxis.y1),
                    x2: String(scene.radiusAxis.x2),
                    y2: String(scene.radiusAxis.y2),
                    stroke: 'var(--line)',
                  }),
                scene.polygons.map((poly) =>
                  h.g.key(poly.key).children(
                    h.path.attrs({
                      d: poly.path,
                      fill: poly.color,
                      'fill-opacity': String(poly.fillOpacity),
                      stroke: poly.stroke,
                      'stroke-width': String(poly.strokeWidth),
                    }),
                    poly.dots.map((dot, i) =>
                      h.circle.key(`dot-${i}`).attrs({
                        cx: String(dot.x),
                        cy: String(dot.y),
                        r: String(dot.radius),
                        fill: poly.color,
                        'aria-hidden': 'true',
                      }),
                    ),
                  ),
                ),
                scene.labels.map((label) =>
                  h.svgText
                    .key(label.text)
                    .attrs({
                      x: String(label.x),
                      y: String(label.y),
                      'text-anchor': label.anchor,
                      fill: 'var(--fg)',
                      'font-size': '12',
                      'dominant-baseline': 'middle',
                    })
                    .children(label.valueText ?? label.text),
                ),
              ),
            icons &&
              h.div
                .style({
                  position: 'absolute',
                  bottom: '4px',
                  insetInline: '0',
                  display: 'flex',
                  justifyContent: 'center',
                  gap: '12px',
                })
                .children(
                  scene.legend.map((item) =>
                    h.div
                      .key(item.key)
                      .style({
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '12px',
                        color: 'var(--fg-muted)',
                      })
                      .children(
                        h.span
                          .style({ width: '8px', height: '8px', backgroundColor: item.color })
                          .children(''),
                        Icon(h, {
                          icon: item.key === 'desktop' ? ArrowDownFromLine : ArrowUpFromLine,
                          size: 12,
                        }),
                        item.label,
                      ),
                  ),
                ),
          ),
      ),
      CardFooter(h).children(
        h.div.children('Trending up by 5.2% this month'),
        h.div.style({ color: 'var(--fg-muted)' }).children('January - June 2024'),
      ),
    );
  },
});
export function RadarChart<M>(h: Html.H<M>, options: RadarChartOptions) {
  return Chart(h, { key: options.name, props: options, onEmit: discardMessage });
}
