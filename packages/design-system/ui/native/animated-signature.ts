import * as Native from '@effect/ui-native/Native';
import type { AnimatedSignatureOptions } from '@repo/design-system/ui/animated-signature-options';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';
import { svgTraces } from '@repo/design-system/ui/native/styles/svg-traces';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import {
  nativeStroke,
  signatureStrokes,
  traceSeconds,
} from '@repo/design-system/ui/svg-trace-motion';
import { SAMPLE_SIGNATURE, SIGNATURE_VIEW_BOX } from '@repo/design-system/ui/svg-trace-paths';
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

const Control = Native.component({
  name: 'AnimatedSignature',
  reads: nativeThemeReads,
  props: Schema.Struct({
    paths: Schema.Array(Schema.String),
    viewBox: Schema.String,
    duration: Schema.Number,
    gap: Schema.Number,
    strokeWidth: Schema.Number,
    label: Schema.String,
  }),
  model: TraceModel,
  message: TraceMessage,
}).make({
  init: traceInit,
  update: { Ticked: ($, tick) => $.evolve(traceTicked($.model, tick)) },
  subscriptions: ({ model, props }) =>
    traceSubscriptions(
      model,
      model.elapsedMs <
        traceSeconds(signatureStrokes(props.paths, props.duration, props.gap)) * 1000,
    ),
  view: (h, model) => {
    const { paths, viewBox, duration, gap, strokeWidth, label } = h.props;
    const [rawMinX, rawMinY, rawWidth, rawHeight] = viewBox.trim().split(/\s+/u).map(Number);
    const minX = rawMinX !== undefined && Number.isFinite(rawMinX) ? rawMinX : 0;
    const minY = rawMinY !== undefined && Number.isFinite(rawMinY) ? rawMinY : 0;
    const width =
      rawWidth !== undefined && Number.isFinite(rawWidth) && rawWidth > 0 ? rawWidth : 1000;
    const height =
      rawHeight !== undefined && Number.isFinite(rawHeight) && rawHeight > 0 ? rawHeight : 320;
    return h.view
      .prop('accessible', true)
      .prop('accessibilityRole', 'image')
      .prop('accessibilityLabel', label)
      .style(svgTraces(h.reads.theme).signature.view)
      .children(
        chartSurface
          .style({ width: '100%', aspectRatio: width / height })
          .prop('minX', minX)
          .prop('minY', minY)
          .prop('vbWidth', width)
          .prop('vbHeight', height)
          .prop('bbWidth', '100%')
          .prop('bbHeight', '100%')
          .children(
            signatureStrokes(paths, duration, gap).map((stroke, index) => {
              const frame = nativeStroke(stroke, model.elapsedMs);
              return chartPath
                .key(`stroke-${index}`)
                .prop('d', frame.d)
                .prop('fill', 'none')
                .prop('stroke', h.reads.theme.fg)
                .prop('strokeOpacity', frame.visible ? 1 : 0)
                .prop('strokeWidth', strokeWidth)
                .prop('strokeLinecap', ROUND)
                .prop('strokeLinejoin', ROUND)
                .prop('strokeDasharray', [...frame.dasharray])
                .prop('strokeDashoffset', frame.dashoffset);
            }),
          ),
      );
  },
});

/** A stroke that draws itself, like a pen signing. Pass a new `replay` to draw again. */
export function animatedSignature<M>(h: ThemedH<M>, options: AnimatedSignatureOptions = {}) {
  return Control(h, {
    key: `${options.key ?? 'animated-signature'}-${options.replay ?? 0}`,
    props: {
      paths: options.paths ?? [SAMPLE_SIGNATURE],
      viewBox: options.viewBox ?? SIGNATURE_VIEW_BOX,
      duration: options.duration ?? 1.8,
      gap: options.gap ?? 0,
      strokeWidth: options.strokeWidth ?? 7,
      label: options.label ?? 'Animated signature',
    },
  });
}
