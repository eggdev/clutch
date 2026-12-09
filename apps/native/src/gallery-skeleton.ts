import { Skeleton } from '@repo/design-system/ui/native/skeleton';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function gallerySkeleton<M>(h: ThemedH<M>) {
  return {
    skeleton: () =>
      h.view
        .style({ width: 320, flexDirection: 'row', alignItems: 'center', gap: 16 })
        .children(
          Skeleton(h, { height: 12, width: 12, round: true }),
          h.view
            .style({ gap: 8 })
            .children(Skeleton(h, { height: 4, width: 62 }), Skeleton(h, { height: 4, width: 50 })),
        ),
  };
}
