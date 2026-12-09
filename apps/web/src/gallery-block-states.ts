import { space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

const layout = stylex.create({
  stack: { display: 'flex', flexDirection: 'column', gap: space[8] },
});

/**
 * A block demo's frame with each state on screen: the live block that the
 * simulator answers, then its loading and error states.
 */
export function blockStates<M>(h: Html.H<M>) {
  return blockFrame(h).class(stylex.props(layout.stack).className);
}
