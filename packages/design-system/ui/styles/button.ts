import {
  color,
  font,
  leading,
  radius,
  shadow,
  size,
  space,
  text,
  weight,
} from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/*
 * A hover sits in `@media (hover: hover)`, so a touch never keeps it. StyleX
 * raises a rule inside an at-rule over a plain pseudo-class, so each pressed
 * value repeats under the same query to win over the hover, as the press
 * comes after the hover on the web. A disabled button keeps focus, so it has
 * `aria-disabled` and not `:disabled`.
 */
export const button = stylex.create({
  base: {
    flexShrink: 0,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.control,
    fontFamily: font.sans,
    fontSize: text.label,
    lineHeight: leading.label,
    fontWeight: weight.semibold,
    outlineStyle: 'none',
    transitionProperty: 'scale, opacity, background-color, border-color',
    boxShadow: { default: null, ':focus-visible': shadow.focus },
    opacity: { default: null, '[aria-disabled="true"]': 0.5 },
  },
  regular: { height: size.control, paddingInline: space[4] },
  small: {
    height: { default: space[9], '@media (pointer: coarse)': size.control },
    paddingInline: space[3],
  },
  primary: {
    backgroundColor: {
      default: color.accent,
      ':hover': { '@media (hover: hover)': color.accentHover },
      ':active': { default: color.accentHover, '@media (hover: hover)': color.accentHover },
    },
    color: color.onAccent,
  },
  danger: {
    backgroundColor: color.danger,
    color: color.onAccent,
    opacity: {
      default: null,
      ':hover': { '@media (hover: hover)': 0.9 },
      ':active': { default: 0.8, '@media (hover: hover)': 0.8 },
      '[aria-disabled="true"]': 0.5,
    },
  },
  ghost: {
    backgroundColor: {
      default: color.transparent,
      ':hover': { '@media (hover: hover)': color.hover },
      ':active': { default: color.press, '@media (hover: hover)': color.press },
    },
    color: color.fg,
  },
  default: {
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: {
      default: color.surface,
      ':hover': { '@media (hover: hover)': color.hover },
      ':active': { default: color.press, '@media (hover: hover)': color.press },
    },
    color: color.fg,
  },
});

/**
 * Native draws each button at least the control height, with a zero-width
 * border in the line color and a label with no line height. It lays out as
 * a native column, not a web row. A pressed danger button dims to 85% over
 * its own color.
 *
 * tools/design-tokens.ts reads this override by name to generate the native style.
 * @public
 */
export const buttonNative = {
  base: { display: null, lineHeight: null, borderWidth: 0, borderColor: color.line },
  regular: { height: null, minHeight: size.control },
  danger: {
    backgroundColor: { default: color.danger, ':active': color.danger },
    opacity: { default: null, ':active': 0.85, '[aria-disabled="true"]': 0.5 },
  },
};
