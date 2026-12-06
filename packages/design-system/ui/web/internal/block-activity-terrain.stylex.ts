import * as stylex from '@stylexjs/stylex';

/** Web only: the canvas the terrain is drawn on, its focus ring, the hint that lets touches through and the arrow that flips for a fall. */
export const blockActivityTerrainWeb = stylex.create({
  canvas: {
    display: 'block',
    width: '100%',
    height: '100%',
    borderRadius: 'calc(var(--spacing) * 2)',
    touchAction: 'none',
    userSelect: 'none',
    outlineStyle: 'none',
    boxShadow: {
      default: null,
      ':focus-visible': '0 0 0 2px color-mix(in oklch, var(--focus) 70%, transparent)',
    },
  },
  hint: { pointerEvents: 'none' },
  flipped: { transform: 'rotate(180deg)' },
});
