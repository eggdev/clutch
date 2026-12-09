import { galleryIcons } from '@repo/application/ui/gallery';
import { Button } from '@repo/design-system/ui/native/button';
import { EmptyState } from '@repo/design-system/ui/native/empty-state';
import { Icon } from '@repo/design-system/ui/native/icon';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** An empty list with a first step, a bare empty list, and a list that failed to load. */
export function emptyStates<M>(h: ThemedH<M>, press: M) {
  return [
    EmptyState(h, {
      title: 'No files yet',
      icon: Icon(h, { icon: galleryIcons.emptyState, size: 24, color: h.reads.theme.fgMuted }),
      description: 'Upload a file to get started.',
      action: Button(h, { label: 'Upload', small: true, onPress: press }),
    }),
    EmptyState(h, { title: 'Nothing here', description: 'This list has no items.' }),
    EmptyState(h, {
      tone: 'error',
      headingLevel: 3,
      title: 'Files did not load',
      icon: Icon(h, { icon: galleryIcons.error, size: 24, color: h.reads.theme.errorFg }),
      description: 'The connection dropped. Your files are safe.',
      action: Button(h, { label: 'Retry', variant: 'outline', small: true, onPress: press }),
    }),
  ];
}
