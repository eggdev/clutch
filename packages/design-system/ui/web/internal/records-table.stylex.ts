import { color, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** Web only: a collapsed table grid, a sticky header, a hover tint on rows and a touch-size Actions button. */
export const recordsTableWeb = stylex.create({
  table: { borderCollapse: 'collapse' },
  focus: {
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring-offset)' },
  },
  checkbox: { marginInlineEnd: space[2] },
  /** A coarse pointer gets a 44px Actions button. */
  action: { minHeight: { default: space[9], '@media (pointer: coarse)': space[11] } },
  tag: { marginInlineEnd: space[1] },
  head: { position: 'sticky', top: 0, zIndex: 2 },
  row: {
    backgroundColor: {
      default: color.surface,
      ':hover': { default: null, '@media (hover: hover)': color.panelTint },
    },
  },
});
