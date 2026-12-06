import { Animation } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { LoadingStateOptions } from '@repo/design-system/ui/loading-state-options';
import {
  formatElapsed,
  loadingProps,
  loadingSpec,
  loadingState,
  patterns,
  pixelFrames,
  pixelRest,
} from '@repo/design-system/ui/loading-state-state';
import { loadingState as styles } from '@repo/design-system/ui/native/styles/loading-state';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Control = Native.component({ ...loadingSpec, reads: nativeThemeReads }).make({
  ...loadingState,
  view: (h, model) => {
    const s = styles(h.reads.theme);
    const { label, variant, showElapsed, className } = h.props;
    const { delays, duration, round } = patterns[variant];
    const still = h.reads.theme.reducedMotion === true;
    const root = h.view
      .style(s.root.view)
      .prop('accessible', true)
      .prop('accessibilityRole', 'progressbar')
      .prop('accessibilityLabel', label)
      .prop('accessibilityLiveRegion', 'polite');
    return (className ? root.prop('className', className) : root).children(
      h.view
        .style(s.grid.view)
        .prop('accessibilityElementsHidden', true)
        .prop('importantForAccessibility', 'no-hide-descendants')
        .children(
          delays.map((delay, index) => {
            const pixel = h.view.key(String(index)).style({
              ...s.pixel.view,
              ...(round && s.round.view),
              ...(delay === null && s.off.view),
              ...(delay !== null && still && s.rest.view),
            });
            if (delay === null || still) {
              return pixel;
            }
            return pixel.pipe(
              Animation.style(
                { opacity: 1 },
                {
                  config: { type: 'frames', frames: pixelFrames(delay, duration), iterations: -1 },
                },
                { opacity: pixelRest },
              ),
            );
          }),
        ),
      h.text.style(s.label.text).children(label),
      showElapsed ? h.text.style(s.elapsed.text).children(formatElapsed(model.ds)) : null,
    );
  },
});

/**
 * ```ts
 * LoadingState(h, { label: 'Churning' });
 * LoadingState(h, { label: 'Reading files', variant: 'Orbit' });
 * ```
 */
export function LoadingState<M>(h: ThemedH<M>, options: LoadingStateOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: loadingProps(options),
  });
}
