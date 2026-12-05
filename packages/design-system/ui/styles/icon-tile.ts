import { color, radius } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const iconTile = stylex.create({
  root: {
    position: 'relative',
    display: 'inline-flex',
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    verticalAlign: 'middle',
    borderRadius: radius.control,
    color: color.fg,
    isolation: 'isolate',
    '::after': {
      content: '""',
      position: 'absolute',
      zIndex: -1,
      inset: 'calc(var(--spacing) * .75)',
      borderRadius: 'calc(var(--radius-control) - var(--spacing))',
    },
  },
  outline: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.bg,
  },
  elevated: {
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: color.bg,
    backgroundColor: color.press,
    color: color.fg,
  },
  soft: {
    padding: 'calc(var(--spacing) * .75)',
    backgroundColor: color.transparent,
    '::after': {
      borderWidth: 'var(--spacing-hairline)',
      borderStyle: 'solid',
      borderColor: color.line,
      backgroundColor: color.transparent,
    },
  },
  solid: { backgroundColor: color.accent, color: color.onAccent },
  frame: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    padding: 'calc(var(--spacing) * .75)',
    backgroundColor: color.press,
    '::after': {
      borderWidth: 'var(--spacing-hairline)',
      borderStyle: 'solid',
      borderColor: color.line,
      backgroundColor: color.surface,
      boxShadow: 'var(--elevation-card)',
    },
  },
  xs: { width: 'calc(var(--spacing) * 6)', height: 'calc(var(--spacing) * 6)' },
  sm: { width: 'calc(var(--spacing) * 8)', height: 'calc(var(--spacing) * 8)' },
  defaultSize: { width: 'calc(var(--spacing) * 10)', height: 'calc(var(--spacing) * 10)' },
  lg: { width: 'calc(var(--spacing) * 12)', height: 'calc(var(--spacing) * 12)' },
  xl: { width: 'calc(var(--spacing) * 14)', height: 'calc(var(--spacing) * 14)' },
  defaultRadius: { borderRadius: radius.control },
  fullRadius: { borderRadius: radius.pill },
});

/** @public */
export const iconTileNative = {
  root: { verticalAlign: null, isolation: null, '::after': null },
  outline: {},
  elevated: {},
  soft: { '::after': null, backgroundColor: null },
  solid: {},
  frame: { '::after': null },
  defaultRadius: {},
  fullRadius: {},
} as const;
