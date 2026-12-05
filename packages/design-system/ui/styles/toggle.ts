import * as stylex from '@stylexjs/stylex';

export const toggle = stylex.create({
  base: {
    color: { default: 'var(--fg)', ':hover': { '@media (hover: hover)': 'var(--fg-muted)' } },
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: 'calc(var(--spacing) * 5)',
    fontWeight: 'var(--font-weight-medium)',
    fontFamily: 'var(--font-sans)',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 'calc(var(--spacing) * 1.6)',
    backgroundColor: {
      default: 'transparent',
      ':hover': { '@media (hover: hover)': 'var(--surface)' },
    },
    boxShadow: { default: null, ':focus-visible': 'var(--elevation-focus)' },
    outlineStyle: 'none',
    transitionProperty: 'color, background-color, border-color',
    transitionDuration: 'var(--speed-quick)',
  },
  outline: {
    borderColor: 'var(--press)',
    borderWidth: 1,
    borderStyle: 'solid',
    backgroundColor: {
      default: 'transparent',
      ':hover': { '@media (hover: hover)': 'var(--hover)' },
    },
  },
  selected: {
    color: { default: 'var(--card-fg)', ':hover': { '@media (hover: hover)': 'var(--card-fg)' } },
    backgroundColor: {
      default: 'var(--hover)',
      ':hover': { '@media (hover: hover)': 'var(--hover)' },
    },
  },
  disabled: { opacity: 0.5 },
  regular: { height: 'calc(var(--spacing) * 10)', paddingInline: 'calc(var(--spacing) * 3)' },
  sm: { height: 'calc(var(--spacing) * 9)', paddingInline: 'calc(var(--spacing) * 2.5)' },
  lg: { height: 'calc(var(--spacing) * 11)', paddingInline: 'calc(var(--spacing) * 5)' },
});
