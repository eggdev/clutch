import type * as Native from '@effect/ui-native/Native';
import { emptyState } from '@repo/design-system/ui/native/styles/empty-state';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { EmptyOptions } from '@repo/design-system/ui/options';

export function EmptyState<M, R = never>(
  h: ThemedH<M>,
  options: EmptyOptions<Native.NoTextInput<M, R>>,
) {
  const styles = emptyState(h.reads.theme);
  return h.view
    .style(styles.root.view)
    .children(
      options.icon !== undefined &&
        options.icon !== null &&
        h.view.style(styles.iconBox.view).children(options.icon),
      h.view
        .style(styles.copy.view)
        .children(
          h.text.style(styles.title.text).children(options.title),
          Boolean(options.description) &&
            h.text.style(styles.description.text).children(options.description),
        ),
      options.action !== undefined && options.action !== null && h.view.children(options.action),
    );
}
