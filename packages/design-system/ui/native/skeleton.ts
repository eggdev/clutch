import { Animation } from '@effect/ui-native/kit';
import { skeleton } from '@repo/design-system/ui/native/styles/skeleton';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { SurfacePartOptions } from '@repo/design-system/ui/options';

const cubicBezier = (x: number, x1: number, y1: number, x2: number, y2: number) => {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 16; i++) {
    const t = (low + high) / 2;
    const inverse = 1 - t;
    const curveX = 3 * inverse ** 2 * t * x1 + 3 * inverse * t ** 2 * x2 + t ** 3;
    if (curveX < x) {
      low = t;
    } else {
      high = t;
    }
  }
  const t = (low + high) / 2;
  const inverse = 1 - t;
  return 3 * inverse ** 2 * t * y1 + 3 * inverse * t ** 2 * y2 + t ** 3;
};

const pulse = {
  config: {
    type: 'frames',
    frames: Array.from({ length: 121 }, (_, frame) => {
      const progress = frame / 120;
      return progress <= 0.5
        ? cubicBezier(progress * 2, 0.4, 0, 0.6, 1)
        : 1 - cubicBezier((progress - 0.5) * 2, 0.4, 0, 0.6, 1);
    }),
    iterations: -1,
  },
};

export function Skeleton<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  const style = skeleton(h.reads.theme).root.view;
  const view = h.view.style({ ...style, opacity: 1 });
  return (
    h.reads.theme.reducedMotion
      ? view
      : view.pipe(Animation.style({ opacity: 0.5 }, pulse, { opacity: 1 }))
  )
    .prop('accessibilityElementsHidden', true)
    .prop('importantForAccessibility', 'no-hide-descendants');
}
