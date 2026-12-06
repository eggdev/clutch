import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** Web only: a collapsed table grid, a sticky header and a hover tint on rows. */
export const recordsTableWeb = stylex.create({
  table: { borderCollapse: 'collapse' },
  head: { position: 'sticky', top: 0, zIndex: 2 },
  row: {
    backgroundColor: {
      default: color.surface,
      ':hover': { default: null, '@media (hover: hover)': color.panelTint },
    },
  },
});
