import * as Native from '@effect/ui-native/Native';
import type { LogoTraceLoaderOptions } from '@repo/design-system/ui/logo-trace-loader-options';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';
import { svgTraces } from '@repo/design-system/ui/native/styles/svg-traces';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { logoFrame, logoSettled } from '@repo/design-system/ui/svg-trace-motion';
import {
  LOGO_DEFAULT_SIZE,
  LOGO_DOT_LAYERS,
  LOGO_OUTLINE,
  LOGO_OUTLINE_LENGTH,
  LOGO_STROKE_WIDTH,
} from '@repo/design-system/ui/svg-trace-paths';
import {
  TraceMessage,
  TraceModel,
  traceInit,
  traceSubscriptions,
  traceTicked,
} from '@repo/design-system/ui/svg-trace-state';
import { Schema } from 'effect';

/** Fabric reads the cap and the join as integers: 1 is round. */
const ROUND = 1;
/** The view box is `-8 -8 736 736`. */
const ORIGIN = -8;
const EXTENT = 736;

const Control = Native.component({
  name: 'LogoTraceLoader',
  reads: nativeThemeReads,
  props: Schema.Struct({ loading: Schema.Boolean, size: Schema.Number }),
  model: TraceModel,
  message: TraceMessage,
}).make({
  init: traceInit,
  update: { Ticked: ($, tick) => $.evolve(traceTicked($.model, tick)) },
  subscriptions: ({ model, props }) =>
    traceSubscriptions(model, !logoSettled(props.loading, model.elapsedMs)),
  view: (h, model) => {
    const { loading, size } = h.props;
    const { accentText } = h.reads.theme;
    const frame = logoFrame(loading, model.elapsedMs);
    const length = LOGO_OUTLINE_LENGTH;
    return h.view
      .prop('accessible', true)
      .prop('accessibilityRole', 'progressbar')
      .prop('accessibilityLabel', loading ? 'Loading' : 'Loading complete')
      .prop('accessibilityState', { busy: loading })
      .prop('accessibilityLiveRegion', 'polite')
      .style({ ...svgTraces(h.reads.theme).loader.view, width: size, height: size })
      .children(
        chartSurface
          .style({ width: size, height: size })
          .prop('minX', ORIGIN)
          .prop('minY', ORIGIN)
          .prop('vbWidth', EXTENT)
          .prop('vbHeight', EXTENT)
          .prop('bbWidth', size)
          .prop('bbHeight', size)
          .children(
            chartPath
              .key('trace')
              .prop('d', LOGO_OUTLINE)
              .prop('fill', 'none')
              .prop('stroke', accentText)
              .prop('strokeWidth', LOGO_STROKE_WIDTH)
              .prop('strokeLinecap', ROUND)
              .prop('strokeLinejoin', ROUND)
              .prop('strokeDasharray', [frame.dash * length, (1 - frame.dash) * length])
              .prop('strokeDashoffset', frame.offset * length),
            frame.fill > 0 &&
              chartPath
                .key('plate')
                .prop('d', LOGO_OUTLINE)
                .prop('fill', accentText)
                .prop('fillOpacity', 0.14 * frame.fill),
            frame.fill > 0 &&
              LOGO_DOT_LAYERS.map((layer) =>
                chartPath
                  .key(`dots-${layer.opacity}`)
                  .prop('d', layer.d)
                  .prop('fill', accentText)
                  .prop('fillOpacity', layer.opacity * frame.fill),
              ),
          ),
      );
  },
});

/**
 * A loader that traces a logo's outline while `loading`, then closes it and fades the logo in.
 * The loader starts over each time `loading` changes.
 */
export function LogoTraceLoader<M>(h: ThemedH<M>, options: LogoTraceLoaderOptions) {
  return Control(h, {
    key: `${options.key ?? 'logo-trace-loader'}-${options.loading ? 'loading' : 'loaded'}`,
    props: { loading: options.loading, size: options.size ?? LOGO_DEFAULT_SIZE },
  });
}
