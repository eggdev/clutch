import type * as Native from '@effect/ui-native/Native';
import { empty } from '@repo/design-system/ui/native/styles/empty';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { EmptyOptions } from '@repo/design-system/ui/options';

export function Empty<M, R = never>(
  h: ThemedH<M>,
  options: EmptyOptions<Native.NoTextInput<M, R>>,
) {
  const styles = empty(h.reads.theme);
  return h.view
    .style(styles.root.view)
    .children(
      options.icon !== undefined &&
        options.icon !== null &&
        h.view
          .style(styles.iconBox.view)
          .children(h.view.style(styles.icon.view).children(options.icon)),
      h.view
        .style(styles.copy.view)
        .children(
          h.text.style(styles.title.text).children(options.title),
          Boolean(options.description) &&
            h.text.style(styles.description.text).children(options.description),
        ),
      options.action !== undefined &&
        options.action !== null &&
        h.view.style(styles.action.view).children(options.action),
    );
}
