import type { AnimatedSignatureOptions } from '@repo/design-system/ui/animated-signature-options';
import { svgTraces } from '@repo/design-system/ui/styles/svg-traces';
import { cssEasing, cssSeconds, signatureStrokes } from '@repo/design-system/ui/svg-trace-motion';
import { SAMPLE_SIGNATURE, SIGNATURE_VIEW_BOX } from '@repo/design-system/ui/svg-trace-paths';
import { svgTracesWeb } from '@repo/design-system/ui/web/internal/svg-traces.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/**
 * An SVG stroke that draws itself, like a pen signing: 1.8 s per stroke by default, in a round
 * 7-unit line. Pass a new `replay` to draw again. The drawing is `role="img"`; under
 * `prefers-reduced-motion: reduce` the whole line shows at once.
 */
export function AnimatedSignature<M>(h: Html.H<M>, options: AnimatedSignatureOptions = {}) {
  const replay = options.replay ?? 0;
  const strokes = signatureStrokes(
    options.paths ?? [SAMPLE_SIGNATURE],
    options.duration ?? 1.8,
    options.gap ?? 0,
  );
  return h.svg
    .attrs({
      viewBox: options.viewBox ?? SIGNATURE_VIEW_BOX,
      role: 'img',
      'aria-label': options.label ?? 'Animated signature',
    })
    .class(stylex.props(svgTraces.signature, svgTracesWeb.signature).className, options.className)
    .children(
      strokes.map((stroke, index) =>
        h.path
          .key(`${replay}-${index}`)
          .attrs({
            d: stroke.d,
            fill: 'none',
            pathLength: '1',
            stroke: 'currentColor',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
            'stroke-width': String(options.strokeWidth ?? 7),
          })
          .class(stylex.props(svgTracesWeb.stroke).className)
          .style({
            animationDelay: cssSeconds(stroke.delay),
            animationDuration: cssSeconds(stroke.duration),
            animationTimingFunction: cssEasing(stroke.ease),
          }),
      ),
    );
}
