import type { RadialChartOptions } from '@repo/design-system/ui/chart-options';
import {
  radialBehavior,
  radialChartGeometry,
  radialHasTooltip,
  RadialMessage,
  radialSpec,
  radialTooltip,
} from '@repo/design-system/ui/radial-chart';
import { card } from '@repo/design-system/ui/styles/card';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@repo/design-system/ui/web/card';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

function discardMessage<Message>(_message: Message): undefined {
  return undefined;
}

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

const styles = stylex.create({
  card: { width: 960, maxWidth: '100%', display: 'flex', flexDirection: 'column' },
  header: { alignItems: 'center', paddingBottom: 0 },
  content: { paddingBottom: 0 },
  plot: {
    position: 'relative',
    width: 250,
    maxWidth: '100%',
    aspectRatio: '1',
    marginInline: 'auto',
  },
  svg: { display: 'block', width: '100%', height: '100%', overflow: 'visible' },
  label: { fill: 'var(--fg)', fontSize: 12 },
  tooltip: {
    position: 'absolute',
    zIndex: 1,
    pointerEvents: 'none',
    padding: 8,
    border: '1px solid var(--line)',
    borderRadius: 8,
    backgroundColor: 'var(--bg)',
    whiteSpace: 'nowrap',
  },
  footer: { flexDirection: 'column', gap: 8, fontSize: 14, lineHeight: 1 },
  muted: { color: 'var(--fg-muted)' },
});

function render<M>(
  h: Html.H<M>,
  options: RadialChartOptions,
  focused: number,
  emit: (message: typeof RadialMessage.Type) => M,
) {
  const scene = radialChartGeometry(options.name, options);
  const interactive = radialHasTooltip(options.name);
  const tooltip = interactive ? radialTooltip(scene, focused) : undefined;
  return Card(h, { className: stylex.props(styles.card).className }).children(
    CardHeader(h, { className: stylex.props(styles.header).className }).children(
      CardTitle(h).children(scene.title),
      CardDescription(h).children('January - June 2024'),
    ),
    CardContent(h, { className: stylex.props(card.content, styles.content).className }).children(
      h.div.class(stylex.props(styles.plot).className).children(
        h.svg
          .class(stylex.props(styles.svg).className)
          .attrs({
            viewBox: `0 0 ${scene.width} ${scene.height}`,
            role: interactive ? 'group' : 'img',
            'aria-label': scene.title,
          })
          .on('pointerleave', () =>
            interactive ? emit(RadialMessage.Focus({ index: -1 })) : undefined,
          )
          .on('keydown', (event) =>
            interactive && event.key === 'Escape' ? emit(RadialMessage.Escape()) : undefined,
          )
          .children(
            scene.rings.map((ring, i) =>
              h.circle.key(`ring-${i}`).attrs({
                cx: String(ring.cx),
                cy: String(ring.cy),
                r: String(ring.radius),
                fill: 'none',
                stroke: 'var(--line)',
                'stroke-width': '1',
              }),
            ),
            scene.arcs.map((arc, index) =>
              h.path
                .key(arc.label)
                .attrs({
                  d: arc.path,
                  fill: arc.color,
                  role: 'img',
                  'aria-label': `${arc.label}: ${arc.value}`,
                  tabindex: interactive ? '0' : undefined,
                })
                .on('pointerenter', () =>
                  interactive ? emit(RadialMessage.Focus({ index })) : undefined,
                )
                .on('focus', () => (interactive ? emit(RadialMessage.Focus({ index })) : undefined))
                .on('blur', () =>
                  interactive ? emit(RadialMessage.Focus({ index: -1 })) : undefined,
                ),
            ),
            scene.labels.map((label) =>
              h.svgText
                .key(label.text)
                .class(stylex.props(styles.label).className)
                .attrs({
                  x: String(label.x),
                  y: String(label.y),
                  fill: label.color,
                  'text-anchor': 'middle',
                  'dominant-baseline': 'middle',
                })
                .children(label.text),
            ),
            scene.centerLabel &&
              h.g.children(
                h.svgText
                  .attrs({
                    x: String(scene.cx),
                    y: String(scene.cy - 5),
                    'text-anchor': 'middle',
                    'dominant-baseline': 'middle',
                    class: 'radial-center-value',
                  })
                  .children(String(scene.centerLabel.value)),
                h.svgText
                  .attrs({
                    x: String(scene.cx),
                    y: String(scene.cy + 18),
                    'text-anchor': 'middle',
                    'dominant-baseline': 'middle',
                    fill: 'var(--fg-muted)',
                  })
                  .children(scene.centerLabel.text),
              ),
          ),
      ),
      tooltip &&
        h.div
          .attr('role', 'tooltip')
          .style({
            position: 'absolute',
            zIndex: '1',
            pointerEvents: 'none',
            padding: '8px',
            border: '1px solid var(--line)',
            borderRadius: '8px',
            backgroundColor: 'var(--bg)',
            whiteSpace: 'nowrap',
            [tooltip.right ? 'right' : 'left']:
              `${(tooltip.right ? scene.width - tooltip.x : tooltip.x) + 10}px`,
            [tooltip.bottom ? 'bottom' : 'top']:
              `${(tooltip.bottom ? scene.height - tooltip.y : tooltip.y) + 10}px`,
          })
          .children(
            h.span.style({ color: tooltip.color }).children(tooltip.label),
            h.span.children(` ${tooltip.value}`),
          ),
    ),
    CardFooter(h, { className: stylex.props(styles.footer).className }).children(
      h.div.children('Trending up by 5.2% this month'),
      h.div
        .class(stylex.props(styles.muted).className)
        .children('Showing total visitors for the last 6 months'),
    ),
  );
}

const Chart = Html.component(radialSpec).make({
  ...radialBehavior,
  view: (h, model) => render(h, radialOptions(h.props), model.focused, (message) => message),
});

export function RadialChart<M>(h: Html.H<M>, options: RadialChartOptions) {
  return Chart(h, { key: options.name, props: options, onEmit: discardMessage });
}
