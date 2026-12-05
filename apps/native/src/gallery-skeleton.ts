import { Skeleton } from '@repo/design-system/ui/native/skeleton';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function gallerySkeleton<M>(h: ThemedH<M>) {
  return {
    skeleton: () =>
      h.view
        .style({ width: 320, flexDirection: 'row', alignItems: 'center', gap: 16 })
        .children(
          Skeleton(h).style({ width: 48, height: 48, borderRadius: 24 }),
          h.view
            .style({ gap: 8 })
            .children(
              Skeleton(h).style({ width: 250, height: 16 }),
              Skeleton(h).style({ width: 200, height: 16 }),
            ),
        ),
  };
}
