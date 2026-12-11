import type { AppleHelloOptions } from '@repo/design-system/ui/apple-hello-options';
import { svgTraces } from '@repo/design-system/ui/styles/svg-traces';
import { cssEasing, cssSeconds, helloStrokes } from '@repo/design-system/ui/svg-trace-motion';
import { HELLO_STROKE_WIDTH, HELLO_VIEW_BOX } from '@repo/design-system/ui/svg-trace-paths';
import { svgTracesWeb } from '@repo/design-system/ui/web/internal/svg-traces.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/**
 * A cursive "hello" that writes itself in one continuous line, in two strokes: the swash with the
 * tall h loop, then "ello". Pass a new `replay` to draw again. Under `prefers-reduced-motion:
 * reduce` the whole word shows at once.
 */
export function appleHello<M>(h: Html.H<M>, options: AppleHelloOptions = {}) {
  const replay = options.replay ?? 0;
  return h.svg
    .attrs({
      viewBox: HELLO_VIEW_BOX,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': String(HELLO_STROKE_WIDTH),
      role: 'img',
      'aria-label': options.label ?? 'hello',
    })
    .class(stylex.props(svgTraces.hello, svgTracesWeb.hello).className, options.className)
    .children(
      helloStrokes(options.duration ?? 0.9).map((stroke, index) =>
        h.path
          .key(`${replay}-${index}`)
          .attrs({
            d: stroke.d,
            pathLength: '1',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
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
