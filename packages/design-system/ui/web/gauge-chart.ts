import {
  gaugeBehavior,
  gaugeMinWidth,
  gaugeMode,
  gaugeResponsiveSize,
  gaugeSpec,
  gaugeTrackHeight,
} from '@repo/design-system/ui/gauge-layout';
import type { GaugeMessage, GaugeModelType } from '@repo/design-system/ui/gauge-layout';
import type { GaugeOptions } from '@repo/design-system/ui/gauge-options';
import { measureGauge } from '@repo/design-system/ui/web/internal/gauge-measure';
import { gaugeBody } from '@repo/design-system/ui/web/internal/gauge-plot';
import { gauge } from '@repo/design-system/ui/web/internal/gauge-styles';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

type H = Html.H<typeof GaugeMessage.Type>;

/** The box a responsive gauge fills, and the layer over it that the page measures. */
function measured(h: H, body: ReturnType<typeof gaugeBody<typeof GaugeMessage.Type>> | undefined) {
  return h.div
    .class(stylex.props(gauge.measure).className)
    .children(
      body === undefined
        ? h.div.class(stylex.props(gauge.measured).className).onMount(measureGauge({}))
        : h.div
            .class(stylex.props(gauge.measured).className)
            .onMount(measureGauge({}))
            .children(body),
    );
}

function responsive(h: H, options: GaugeOptions, model: GaugeModelType) {
  const size = gaugeResponsiveSize(options, model);
  const body = size && gaugeBody(h, options, size);
  if (options.orientation === 'linear') {
    return h.div.class(stylex.props(gauge.fluidTrack).className, options.className).children(
      h.div
        .class(stylex.props(gauge.trackFrame).className)
        .style({
          height: `${gaugeTrackHeight(options)}px`,
          minWidth: `${gaugeMinWidth(options)}px`,
        })
        .children(measured(h, body)),
    );
  }
  return h.div
    .class(stylex.props(gauge.fluid).className, options.className)
    .style({ minWidth: `${gaugeMinWidth(options)}px` })
    .children(h.div.class(stylex.props(gauge.arcFrame).className).children(measured(h, body)));
}

const Shell = Html.component(gaugeSpec).make({
  ...gaugeBehavior,
  view: (h, model) => responsive(h, h.props.options, model),
});

/**
 * A notched arc or linear gauge. Give an arc a width and a height, or a linear gauge a width, to
 * pin its box. Otherwise it fills its parent, as the source does, and `key` must be unique on the
 * page because that gauge measures itself.
 */
export function Gauge<M>(h: Html.H<M>, options: GaugeOptions) {
  const mode = gaugeMode(options);
  if (mode === 'arc') {
    return h.div
      .class(stylex.props(gauge.pinned).className, options.className)
      .children(gaugeBody(h, options, { width: options.width ?? 0, height: options.height ?? 0 }));
  }
  if (mode === 'linear') {
    return h.div
      .class(stylex.props(gauge.fluid).className, options.className)
      .style({ width: `${options.width}px` })
      .children(
        gaugeBody(h, options, { width: options.width ?? 0, height: gaugeTrackHeight(options) }),
      );
  }
  return Shell(h, { key: options.key ?? 'gauge', props: { options } });
}
