import type { LoadingStateOptions } from '@repo/design-system/ui/loading-state-options';
import {
  formatElapsed,
  loadingProps,
  loadingSpec,
  loadingState,
  patterns,
} from '@repo/design-system/ui/loading-state-state';
import { loadingState as styles } from '@repo/design-system/ui/styles/loading-state';
import {
  loadingMotion,
  pixelDelay,
} from '@repo/design-system/ui/web/internal/loading-state.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const Control = Html.component(loadingSpec).make({
  ...loadingState,
  view: (h, model) => {
    const { label, variant, showElapsed, className } = h.props;
    const { delays, round } = patterns[variant];
    const motion = variant === 'Orbit' ? loadingMotion.orbit : loadingMotion.drive;
    return h.div
      .attrs({ role: 'status', 'aria-live': 'polite' })
      .class(stylex.props(styles.root).className, className)
      .children(
        h.span
          .attr('aria-hidden', 'true')
          .class(stylex.props(styles.grid).className)
          .children(
            delays.map((delay, index) =>
              h.span
                .key(String(index))
                .class(
                  stylex.props(
                    styles.pixel,
                    round && styles.round,
                    delay === null ? styles.off : [styles.rest, motion, pixelDelay(delay)],
                  ).className,
                ),
            ),
          ),
        h.span.class(stylex.props(styles.label, loadingMotion.shimmer).className).children(label),
        showElapsed
          ? h.span.class(stylex.props(styles.elapsed).className).children(formatElapsed(model.ds))
          : null,
      );
  },
});

/**
 * ```ts
 * LoadingState(h, { label: 'Churning' });
 * LoadingState(h, { label: 'Reading files', variant: 'Orbit' });
 * ```
 */
export function LoadingState<M>(h: Html.H<M>, options: LoadingStateOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: loadingProps(options),
  });
}
