import {
  color,
  font,
  leading,
  radius,
  shadow,
  size,
  text,
} from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const textField = stylex.create({
  field: {
    minWidth: 0,
    height: size.control,
    width: '100%',
    flex: 1,
    borderRadius: radius.control,
    backgroundColor: color.transparent,
    fontFamily: font.sans,
    fontSize: text.body,
    lineHeight: leading.body,
    color: { default: color.fg, '::placeholder': color.fgMuted },
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': shadow.focus },
    opacity: { default: null, ':disabled': 0.5 },
  },
});

/**
 * A native field is at least the control height and fills its row through
 * `flex`. It draws no background and sets no line height, which a native
 * text input would clip.
 *
 * tools/design-tokens.ts reads this override by name to generate the native style.
 * @public
 */
export const textFieldNative = {
  field: {
    height: null,
    minHeight: size.control,
    width: null,
    backgroundColor: null,
    lineHeight: null,
  },
};
