import * as Native from '@effect/ui-native/Native';
import type { RadarChartOptions } from '@repo/design-system/ui/chart-options';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@repo/design-system/ui/native/card';
import { Icon } from '@repo/design-system/ui/native/icon';
import {
  chartSurface as surface,
  chartPath as path,
  chartText as textAt,
} from '@repo/design-system/ui/native/internal/chart-svg';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import {
  radarBehavior,
  radarChartGeometry,
  radarSpec,
  radarMessages,
} from '@repo/design-system/ui/radar-chart';
import { UiSchema } from 'effect/ui';
import { ArrowDownFromLine, ArrowUpFromLine } from 'lucide';

const Message = UiSchema.TaggedEnum(radarMessages);
function discardMessage<Outgoing>(_message: Outgoing): undefined {
  return undefined;
}
const Chart = Native.component({ ...radarSpec, message: Message, reads: nativeThemeReads }).make({
  ...radarBehavior,
  view: (h) => {
    const scene = radarChartGeometry(h.props.name, {
      ...(h.props.width === undefined ? {} : { width: h.props.width }),
      ...(h.props.height === undefined ? {} : { height: h.props.height }),
      ...(h.props.data === undefined ? {} : { data: h.props.data }),
    });
    const t = h.reads.theme;
    const gridFill =
      h.props.name === 'chart-radar-grid-fill' || h.props.name === 'chart-radar-grid-circle-fill';
    return Card(h).children(
      CardHeader(h).children(
        CardTitle(h).children(scene.title),
        CardDescription(h).children('Showing total visitors for the last 6 months'),
      ),
      CardContent(h).children(
        h.view
          .style({
            position: 'relative',
            width: scene.width,
            maxWidth: '100%',
            aspectRatio: 1,
            alignSelf: 'center',
          })
          .children(
            surface
              .style({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 })
              .prop('vbWidth', scene.width)
              .prop('vbHeight', scene.height)
              .prop('bbWidth', '100%')
              .prop('bbHeight', '100%')
              .children(
                scene.grids.map((grid, i) =>
                  grid.type === 'circle'
                    ? path
                        .key(`grid-${i}`)
                        .prop(
                          'd',
                          `M ${scene.cx - grid.radius},${scene.cy} a ${grid.radius},${grid.radius} 0 1,0 ${grid.radius * 2},0 a ${grid.radius},${grid.radius} 0 1,0 ${-grid.radius * 2},0`,
                        )
                        .prop('fill', gridFill ? (scene.series[0]?.color ?? 'none') : 'none')
                        .prop('fillOpacity', gridFill ? 0.2 : 1)
                        .prop('stroke', t.line)
                    : path
                        .key(`grid-${i}`)
                        .prop('d', grid.path ?? '')
                        .prop('fill', gridFill ? (scene.series[0]?.color ?? 'none') : 'none')
                        .prop('fillOpacity', gridFill ? 0.2 : 1)
                        .prop('stroke', t.line),
                ),
                scene.radialLines.map((line, i) =>
                  path
                    .key(`axis-${i}`)
                    .prop('d', `M ${line.x1},${line.y1} L ${line.x2},${line.y2}`)
                    .prop('fill', 'none')
                    .prop('stroke', t.line),
                ),
                scene.radiusAxis &&
                  path
                    .prop(
                      'd',
                      `M ${scene.radiusAxis.x1},${scene.radiusAxis.y1} L ${scene.radiusAxis.x2},${scene.radiusAxis.y2}`,
                    )
                    .prop('fill', 'none')
                    .prop('stroke', t.line),
                scene.polygons.flatMap((poly) => [
                  path
                    .key(poly.key)
                    .prop('d', poly.path)
                    .prop('fill', poly.color)
                    .prop('fillOpacity', poly.fillOpacity)
                    .prop('stroke', poly.stroke)
                    .prop('strokeWidth', poly.strokeWidth),
                  ...poly.dots.map((dot, i) =>
                    path
                      .key(`dot-${poly.key}-${i}`)
                      .prop(
                        'd',
                        `M ${dot.x - dot.radius},${dot.y} a ${dot.radius},${dot.radius} 0 1,0 ${dot.radius * 2},0 a ${dot.radius},${dot.radius} 0 1,0 ${-dot.radius * 2},0`,
                      )
                      .prop('fill', poly.color),
                  ),
                ]),
                scene.labels.map((label) =>
                  textAt(
                    label.x,
                    label.y,
                    label.valueText ?? label.text,
                    t.fg,
                    label.anchor,
                    12,
                    'normal',
                    'middle',
                  ).key(label.text),
                ),
              ),
            scene.legend &&
              h.view
                .style({
                  position: 'absolute',
                  bottom: 4,
                  left: 0,
                  right: 0,
                  flexDirection: 'row',
                  justifyContent: 'center',
                  gap: 12,
                })
                .children(
                  scene.legend.map((item) =>
                    h.view
                      .key(item.key)
                      .style({ flexDirection: 'row', alignItems: 'center', gap: 4 })
                      .children(
                        Icon(h, {
                          icon: item.key === 'desktop' ? ArrowDownFromLine : ArrowUpFromLine,
                          size: 12,
                          color: item.color,
                        }),
                        h.text
                          .style({
                            fontFamily: nativeMetrics.fontFamily,
                            fontSize: 12,
                            color: t.fgMuted,
                          })
                          .children(item.label),
                      ),
                  ),
                ),
          ),
      ),
      CardFooter(h).children(
        h.text
          .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 14, color: t.fg })
          .children('Trending up by 5.2% this month'),
        h.text
          .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 14, color: t.fgMuted })
          .children('January - June 2024'),
      ),
    );
  },
});
export function RadarChart<M>(h: ThemedH<M>, options: RadarChartOptions) {
  return Chart(h, { key: options.name, props: options, onEmit: discardMessage });
}
