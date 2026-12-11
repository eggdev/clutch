import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { PasswordInputOptions } from '@repo/design-system/ui/field-options';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeInput } from '@repo/design-system/ui/native/internal/specialty-input';
import { specialty } from '@repo/design-system/ui/native/styles/specialty-input';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import {
  passwordMessage,
  passwordSpec,
  passwordState,
} from '@repo/design-system/ui/specialty-input';
import { Eye, EyeOff } from 'lucide';

const Control = Native.component({ ...passwordSpec, reads: nativeThemeReads }).make({
  ...passwordState,
  view: (h, show) => {
    const style = specialty(h.reads.theme);
    return h.view.style(style.relative.view).children(
      nativeInput(h, h.props.attrs)
        .prop('secureTextEntry', !show)
        .prop('autoCapitalize', 'none')
        .prop('autoCorrect', false)
        .prop('placeholderTextColor', style.input.placeholderTextColor)
        .style({
          ...style.input.view,
          ...style.input.text,
          ...style.password.view,
          ...(h.props.attrs['disabled'] !== undefined && style.input.disabled),
          ...(h.props.attrs['disabled'] !== undefined && { color: h.reads.theme.disabledFg }),
        }),
      Pressable(h, { onPress: passwordMessage.Toggled(), props: { hitSlop: 8 } })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', show ? 'Hide password' : 'Show password')
        .style({ ...style.adorn.view, ...style.right.view })
        .children(icon(h, { icon: show ? EyeOff : Eye, size: 16, color: h.reads.theme.fgMuted })),
    );
  },
});
export function passwordInput<M>(h: ThemedH<M>, options: PasswordInputOptions = {}) {
  return Control(h, {
    key: options.key,
    props: { className: options.className, attrs: options.attrs ?? {} },
  });
}
