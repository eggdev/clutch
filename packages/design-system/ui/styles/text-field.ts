import { color, font, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const textField = stylex.create({
  field: {
    minWidth: 0,
    width: '100%',
    borderRadius: 'calc(var(--spacing) * 1.6)',
    paddingInline: space[3],
    paddingBlock: space[2],
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    color: { default: color.fg, '::placeholder': color.fgMuted },
    borderStyle: 'solid',
    borderWidth: 1,
    borderColor: {
      default: color.line,
      ':hover': { '@media (hover: hover)': 'var(--field-border-hover)' },
      ':focus-visible': 'var(--field-border-focus)',
    },
    backgroundColor: { default: color.press, ':disabled': color.surface },
    outlineStyle: 'none',
    boxShadow: { default: 'var(--shadow-field)', ':focus-visible': 'var(--shadow-field-focus)' },
    opacity: { default: 1, ':disabled': 0.5 },
    transitionProperty: 'border-color,box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  regular: { height: space[9] },
  sm: { height: space[8] },
  multiline: { minHeight: 'calc(var(--spacing) * 20)' },
  file: {
    borderWidth: { default: null, '::file-selector-button': 0 },
    backgroundColor: { default: null, '::file-selector-button': 'transparent' },
    fontSize: { default: null, '::file-selector-button': 'calc(var(--spacing) * 3.5)' },
    fontWeight: { default: null, '::file-selector-button': weight.medium },
  },
});

/** @public */
export const textFieldNative = {
  file: { borderWidth: null, backgroundColor: null, fontSize: null, fontWeight: null },
} as const;
