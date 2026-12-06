import * as stylex from '@stylexjs/stylex';

/**
 * Web only: the hover, focus and pressed states of the block chrome, the
 * screen-reader text and the small layout rules native has no word for.
 */
export const blockChromeWeb = stylex.create({
  nowrap: { whiteSpace: 'nowrap' },
  relative: { position: 'relative' },
  interactive: {
    cursor: 'pointer',
    outlineStyle: 'none',
    transitionProperty: {
      default: 'background-color, color, border-color, opacity',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
  },
  hoverFill: {
    backgroundColor: {
      default: null,
      ':hover': { default: null, '@media (hover: hover)': 'var(--hover)' },
    },
  },
  hoverInk: {
    color: { default: null, ':hover': { default: null, '@media (hover: hover)': 'var(--fg)' } },
  },
  disabled: { cursor: 'not-allowed', pointerEvents: 'none' },
  srOnly: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    margin: '-1px',
    padding: 0,
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
    borderWidth: 0,
  },
  tabular: { fontVariantNumeric: 'tabular-nums' },
  truncate: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  noScrollbar: { scrollbarWidth: 'none' },
  buttonReset: {
    margin: 0,
    appearance: 'none',
    font: 'inherit',
  },
});
