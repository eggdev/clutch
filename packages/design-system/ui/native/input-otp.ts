import * as Native from '@effect/ui-native/Native';
import type {
  InputOTPContext,
  InputOTPGroupOptions,
  InputOTPOptions,
  InputOTPSlotOptions,
} from '@repo/design-system/ui/input-otp-options';
import { otpFocusRange } from '@repo/design-system/ui/input-otp-selection';
import {
  otpBindings,
  otpDisplay,
  otpMessage,
  otpSpec,
  otpState,
  otpView,
} from '@repo/design-system/ui/input-otp-state';
import { Icon } from '@repo/design-system/ui/native/icon';
import { inputOtp } from '@repo/design-system/ui/native/styles/input-otp';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Dot } from 'lucide';

const emptySlot = { char: null, placeholderChar: null, isActive: false, hasFakeCaret: false };

type Keyboard = 'number-pad' | 'decimal-pad' | 'phone-pad' | 'email-address' | 'url' | 'default';
/** The keyboard for a web `inputmode`: the number pad unless the field asks for another. */
const keyboards: ReadonlyMap<string, Keyboard> = new Map([
  ['decimal', 'decimal-pad'],
  ['tel', 'phone-pad'],
  ['email', 'email-address'],
  ['url', 'url'],
  ['text', 'default'],
]);

/**
 * Native has no selection to read, so the active slot follows the text: the
 * slot after the last character, or the last slot once the code is full. That
 * is the range the web host's focus rule selects.
 */
const Control = Native.component({ ...otpSpec, reads: nativeThemeReads }).make({
  ...otpState,
  parts: (p, model) => {
    const { maxLength } = p.props;
    const range = otpFocusRange(otpDisplay(p.props, model), maxLength);
    return {
      ...otpView(p.props, { ...model, ...range }),
      input: p.part('input', (input) =>
        input
          .on('input', ({ value }) => otpMessage.Typed({ value }))
          .on('focus', () => otpMessage.Focused(range))
          .on('blur', () => otpMessage.Blurred()),
      ),
    };
  },
});

type Content<M, R> = Native.NoTextInput<M, R>;

/**
 * One-time code field: a digit box per slot over one hidden text input. The
 * input fills the box area and takes the touch, so a tap anywhere opens the
 * keyboard; it draws nothing and its text shows in the slots.
 */
export function InputOTP<M, R = never>(h: ThemedH<M>, options: InputOTPOptions<M, Content<M, R>>) {
  const styles = inputOtp(h.reads.theme);
  const disabled = options.disabled === true;
  const { attrs = {} } = options;
  return Control(h, {
    ...otpBindings(options),
    view: (p) =>
      h.view.style({ ...styles.container.view, ...(disabled && styles.disabled.view) }).children(
        options.view({ slots: p.slots }),
        p
          .input(h.input)
          .value(p.value)
          .prop('editable', !disabled)
          .prop('maxLength', options.maxLength)
          .prop('keyboardType', keyboards.get(options.inputMode ?? '') ?? 'number-pad')
          .prop('selectionColor', 'transparent')
          .prop('autoCorrect', false)
          .prop('autoCapitalize', 'none')
          .prop('nativeID', attrs['id'])
          .prop('testID', attrs['data-testid'])
          .prop('accessibilityLabel', attrs['aria-label'] ?? attrs['placeholder'] ?? 'Code')
          .prop('accessibilityHint', attrs['aria-description'])
          .style({ ...styles.field.view, ...styles.field.text }),
      ),
  });
}

export function InputOTPGroup<M>(h: ThemedH<M>, _options: InputOTPGroupOptions = {}) {
  return h.view.style(inputOtp(h.reads.theme).group.view);
}

export function InputOTPSlot<M>(
  h: ThemedH<M>,
  otp: InputOTPContext,
  index: number,
  _options: InputOTPSlotOptions = {},
) {
  const styles = inputOtp(h.reads.theme);
  const { char, hasFakeCaret, isActive } = otp.slots[index] ?? emptySlot;
  return h.view
    .prop('pointerEvents', 'none')
    .prop('importantForAccessibility', 'no-hide-descendants')
    .prop('accessibilityElementsHidden', true)
    .style({ ...styles.slot.view, ...(isActive && styles.active.view) })
    .children(
      h.text.style(styles.slot.text).children(char ?? ''),
      hasFakeCaret && h.view.style(styles.caretBox.view).children(h.view.style(styles.caret.view)),
    );
}

export function InputOTPSeparator<M>(h: ThemedH<M>) {
  const styles = inputOtp(h.reads.theme);
  return h.view
    .prop('role', 'separator')
    .style(styles.separator.view)
    .children(Icon(h, { icon: Dot, size: 16, color: h.reads.theme.fgMuted }));
}
