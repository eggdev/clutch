import { color, space, weight, font } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const tabs = stylex.create({
  root: { display: 'flex', flexDirection: 'column' },
  list: {
    display: 'inline-flex',
    height: space[10],
    alignItems: 'center',
    alignSelf: 'flex-start',
    justifyContent: 'center',
    padding: space[1],
    backgroundColor: color.surface,
    borderRadius: 'calc(var(--spacing) * 1.6)',
    color: color.fgMuted,
  },
  tab: {
    display: 'inline-flex',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    paddingInline: space[3],
    paddingBlock: 'calc(var(--spacing) * 1.5)',
    borderRadius: 'calc(var(--spacing) * 1.2)',
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    fontWeight: weight.medium,
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--elevation-focus)' },
  },
  selected: { backgroundColor: color.bg, color: color.fg, boxShadow: 'var(--shadow-specimen)' },
  idle: { color: color.fgMuted },
  disabled: { opacity: 0.5 },
  panel: {
    marginTop: space[2],
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--elevation-focus)' },
  },
});
