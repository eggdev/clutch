import { aspectRatio } from '@repo/design-system/ui/native/styles/aspect-ratio';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { AspectRatioOptions } from '@repo/design-system/ui/options';

/** Yoga derives the height from the available width. */
export const AspectRatio = <M>(h: ThemedH<M>, options: AspectRatioOptions = {}) =>
  h.view.style({ ...aspectRatio(h.reads.theme).frame.view, aspectRatio: options.ratio ?? 1 });
