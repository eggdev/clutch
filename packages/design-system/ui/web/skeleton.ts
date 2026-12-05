import type { SurfacePartOptions } from '@repo/design-system/ui/options';
import { skeleton } from '@repo/design-system/ui/styles/skeleton';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export function Skeleton<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.div.class(stylex.props(skeleton.root).className, options.className);
}
