import type * as Native from '@effect/ui-native/Native';
import { emptyState } from '@repo/design-system/ui/native/styles/empty-state';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { EmptyOptions } from '@repo/design-system/ui/options';

/**
 * The state of a list, a section or a screen with nothing to show. `tone:
 * 'error'` is a load that failed: the error colors, read at once.
 */
export function EmptyState<M, R = never>(
  h: ThemedH<M>,
  options: EmptyOptions<Native.NoTextInput<M, R>>,
) {
  const styles = emptyState(h.reads.theme);
  const error = options.tone === 'error';
  return h.view
    .prop('accessibilityLiveRegion', error ? 'assertive' : 'polite')
    .style(styles.root.view)
    .children(
      options.icon !== undefined &&
        options.icon !== null &&
        h.view
          .style({ ...styles.iconBox.view, ...(error && styles.errorBox.view) })
          .children(h.view.style(styles.icon.view).children(options.icon)),
      h.view.style(styles.copy.view).children(
        h.text
          .prop('accessibilityRole', options.headingLevel === undefined ? undefined : 'header')
          .style({ ...styles.title.text, ...(error && styles.errorTitle.text) })
          .children(options.title),
        Boolean(options.description) &&
          h.text.style(styles.description.text).children(options.description),
      ),
      options.action !== undefined &&
        options.action !== null &&
        h.view.style(styles.action.view).children(options.action),
    );
}
