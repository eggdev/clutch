import type { IxReadingProgressOptions } from '@repo/design-system/ui/ix-reading-progress-options';
import {
  deriveIxReadingProgress,
  ixReadingProgressProps,
  stepFromReadingRatio,
} from '@repo/design-system/ui/ix-reading-progress-state';
import { Icon } from '@repo/design-system/ui/native/icon';
import { ixReadingProgress } from '@repo/design-system/ui/native/styles/ix-reading-progress';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check } from 'lucide';

export function IxReadingProgress<M>(h: ThemedH<M>, options: IxReadingProgressOptions = {}) {
  const props = ixReadingProgressProps(options);
  const styles = ixReadingProgress(h.reads.theme);
  const step = stepFromReadingRatio(props.progress ?? 0, props.steps);
  const derived = deriveIxReadingProgress({
    step,
    steps: props.steps,
    words: props.words,
    wordsPerMinute: props.wordsPerMinute,
    doneLabel: props.doneLabel,
  });

  const root = h.view.style(styles.root.view);
  return (props.className === undefined ? root : root.prop('className', props.className)).children(
    h.view
      .prop('accessible', true)
      .prop('accessibilityRole', 'progressbar')
      .prop('accessibilityLabel', props.label)
      .prop('accessibilityValue', {
        min: 0,
        max: derived.steps,
        now: derived.step,
        text: derived.valueText,
      })
      .style(styles.track.view)
      .children(
        h.view.style(styles.rail.view).children(
          h.view.style({
            ...styles.fill.view,
            width: `${derived.percent}%`,
          }),
        ),
      ),
    derived.estimate
      ? h.view
          .key('estimate')
          .style(styles.estimate.view)
          .children(
            derived.complete
              ? h.view
                  .style(styles.finish.view)
                  .children(
                    Icon(h, { icon: Check, size: 12, color: h.reads.theme.fg }),
                    h.text
                      .style({ ...styles.finishText.text, fontVariant: ['tabular-nums'] })
                      .children(derived.finish),
                  )
              : h.text
                  .style({ ...styles.readout.text, fontVariant: ['tabular-nums'] })
                  .children(derived.readout),
          )
      : null,
  );
}
