import * as Native from '@effect/ui-native/Native';
import type { RadialChartOptions } from '@repo/design-system/ui/chart-options';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@repo/design-system/ui/native/card';
import {
  chartSurface as surface,
  chartPath as path,
  chartText as textAt,
} from '@repo/design-system/ui/native/internal/chart-svg';
import {
  locateChartTouch,
  chartTouchSurface,
} from '@repo/design-system/ui/native/internal/chart-touch';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import {
  radialBehavior,
  radialChartGeometry,
  radialFocusCount,
  radialHasTooltip,
  radialHit,
  radialMessages,
  radialSpec,
  radialTooltip,
} from '@repo/design-system/ui/radial-chart';
import { UiSchema } from 'effect/ui';

const Message = UiSchema.TaggedEnum({ ...radialMessages });

function radialOptions(props: {
  readonly name: RadialChartOptions['name'];
  readonly width?: number | undefined;
  readonly height?: number | undefined;
  readonly data?: RadialChartOptions['data'] | undefined;
}): RadialChartOptions {
  return {
    name: props.name,
    ...(props.width === undefined ? {} : { width: props.width }),
    ...(props.height === undefined ? {} : { height: props.height }),
    ...(props.data === undefined ? {} : { data: props.data }),
  };
}
type RadialMessageType = typeof Message.Type;

function view(h: ThemedH<RadialMessageType>, options: RadialChartOptions, focused: number) {
  const scene = radialChartGeometry(options.name, options);
  const interactive = radialHasTooltip(options.name);
  const tip = interactive ? radialTooltip(scene, focused) : undefined;
  const t = h.reads.theme;
  return Card(h).children(
    CardHeader(h).children(
      CardTitle(h).children(scene.title),
      CardDescription(h).children('January - June 2024'),
    ),
    CardContent(h).children(
      h.view
        .style({
          width: scene.width,
          maxWidth: '100%',
          aspectRatio: 1,
          alignSelf: 'center',
          position: 'relative',
        })
        .children(
          surface
            .style({ position: 'absolute', inset: 0 })
            .prop('vbWidth', scene.width)
            .prop('vbHeight', scene.height)
            .prop('bbWidth', '100%')
            .prop('bbHeight', '100%')
            .children(
              scene.rings.map((ring) =>
                path
                  .key(`ring-${ring.radius}`)
                  .prop(
                    'd',
                    `M ${ring.cx - ring.radius},${ring.cy} a ${ring.radius},${ring.radius} 0 1,0 ${ring.radius * 2},0 a ${ring.radius},${ring.radius} 0 1,0 ${-ring.radius * 2},0`,
                  )
                  .prop('fill', 'none')
                  .prop('stroke', t.line),
              ),
              scene.arcs.map((arc) =>
                path.key(arc.label).prop('d', arc.path).prop('fill', arc.color),
              ),
              scene.labels.map((label) =>
                textAt(
                  label.x,
                  label.y,
                  label.text,
                  label.color,
                  'middle',
                  12,
                  'normal',
                  'middle',
                ).key(label.text),
              ),
              scene.centerLabel && [
                textAt(
                  scene.cx,
                  scene.cy - 5,
                  String(scene.centerLabel.value),
                  t.fg,
                  'middle',
                  24,
                  'bold',
                  'middle',
                ),
                textAt(
                  scene.cx,
                  scene.cy + 18,
                  scene.centerLabel.text,
                  t.fgMuted,
                  'middle',
                  12,
                  'normal',
                  'middle',
                ),
              ],
            ),
          interactive
            ? h.view
                .ref(chartTouchSurface)
                .style({ position: 'absolute', inset: 0 })
                .prop('accessible', true)
                .prop('accessibilityRole', 'adjustable')
                .prop('accessibilityLabel', scene.title)
                .prop('accessibilityValue', {
                  text: tip
                    ? `${tip.label}: ${tip.value}`
                    : scene.arcs.map((arc) => `${arc.label}: ${arc.value}`).join(', '),
                })
                .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
                .on('press', ({ x, y }) => Message.Touched({ x, y }))
                .on('accessibilityAction', ({ actionName }) =>
                  Message.Focus({
                    index:
                      (focused + (actionName === 'decrement' ? -1 : 1) + radialFocusCount(scene)) %
                      radialFocusCount(scene),
                  }),
                )
                .on('pointerMove', ({ offsetX, offsetY }) =>
                  Message.Focus({ index: radialHit(scene, offsetX, offsetY) }),
                )
                .on('pointerLeave', Message.Focus({ index: -1 }))
            : h.view
                .style({ position: 'absolute', inset: 0 })
                .prop('accessible', true)
                .prop('accessibilityRole', 'image')
                .prop(
                  'accessibilityLabel',
                  `${scene.title}. ${scene.arcs.map((arc) => `${arc.label}: ${arc.value}`).join(', ')}`,
                ),
          tip &&
            h.view
              .style({
                position: 'absolute',
                pointerEvents: 'none',
                paddingHorizontal: 8,
                paddingVertical: 6,
                borderWidth: 1,
                borderColor: t.line,
                borderRadius: 8,
                backgroundColor: t.bg,
                ...(tip.right ? { right: scene.width - tip.x + 10 } : { left: tip.x + 10 }),
                ...(tip.bottom ? { bottom: scene.height - tip.y + 10 } : { top: tip.y + 10 }),
              })
              .children(
                h.text
                  .style({ color: tip.color, fontFamily: nativeMetrics.fontFamily, fontSize: 12 })
                  .children(`${tip.label}: ${tip.value}`),
              ),
        ),
    ),
    CardFooter(h).children(
      h.text
        .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 14, color: t.fg })
        .children('Trending up by 5.2% this month'),
      h.text
        .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 14, color: t.fgMuted })
        .children('Showing total visitors for the last 6 months'),
    ),
  );
}

const Chart = Native.component({ ...radialSpec, message: Message, reads: nativeThemeReads }).make({
  ...radialBehavior,
  update: {
    ...radialBehavior.update,
    Touched: ($, { x, y }) => $.run(locateChartTouch.make({ x, y })),
    Located: ($, { x, y }) => {
      const scene = radialChartGeometry($.props.name, radialOptions($.props));
      return $.evolve({ focused: radialHit(scene, x * scene.width, y * scene.height) });
    },
  },
  view: (h, model) => view(h, radialOptions(h.props), model.focused),
});

export function RadialChart<M>(h: ThemedH<M>, options: RadialChartOptions) {
  return Chart(h, { key: options.name, props: options });
}
