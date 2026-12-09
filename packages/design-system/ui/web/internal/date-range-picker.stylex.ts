import { color, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** The range picker's web-only parts: presets go beside the calendar on a wide screen. */
export const dateRangePickerWeb = stylex.create({
  body: {
    flexDirection: { default: 'column', '@media (min-width: 40rem)': 'row' },
    /** On a phone the popup never passes the screen's edges, so its months wrap. */
    maxWidth: 'calc(100dvw - var(--spacing) * 8)',
  },
  presets: {
    flexDirection: { default: 'row', '@media (min-width: 40rem)': 'column' },
    borderBottomStyle: 'solid',
    borderBottomWidth: { default: 1, '@media (min-width: 40rem)': 0 },
    borderRightWidth: { default: 0, '@media (min-width: 40rem)': 1 },
    borderRightStyle: 'solid',
    borderRightColor: color.line,
  },
  footer: { borderTopStyle: 'solid' },
  preset: {
    cursor: 'pointer',
    textAlign: 'start',
    outlineStyle: 'none',
    minHeight: { default: space[8], '@media (pointer: coarse)': space[11] },
    backgroundColor: { default: null, ':hover': color.hover },
    boxShadow: { default: 'none', ':focus-visible': 'var(--shadow-ring-offset)' },
    transitionProperty: {
      default: 'background-color',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
  },
});
