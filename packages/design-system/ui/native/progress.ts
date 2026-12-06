import type { ProgressOptions } from '@repo/design-system/ui/choice-options';
import { range } from '@repo/design-system/ui/native/styles/range';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { progressValue } from '@repo/design-system/ui/range-state';

const sizeKeys = { sm: 'progressSm', md: 'progressMd', lg: 'progressLg' } as const;

export function Progress<M>(h: ThemedH<M>, o: ProgressOptions = {}) {
  const { value, max, percent } = progressValue(o);
  const styles = range(h.reads.theme);
  const size = o.size === undefined ? undefined : styles[sizeKeys[o.size]].view;
  return h.view
    .prop('accessible', true)
    .prop('accessibilityLabel', o.label ?? 'Progress')
    .prop('accessibilityRole', 'progressbar')
    .prop('accessibilityValue', { min: 0, max, now: value })
    .prop('accessibilityState', { busy: value === undefined })
    .style({ ...styles.progress.view, ...size })
    .children(h.view.style({ ...styles.progressFill.view, width: `${percent}%` }));
}
