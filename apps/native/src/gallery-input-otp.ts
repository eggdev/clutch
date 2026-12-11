import * as Native from '@effect/ui-native/Native';
import {
  otpSampleCode,
  otpSampleLines,
  otpSampleMessage,
  otpSampleSpec,
  otpSampleState,
  otpSignInCopy,
} from '@repo/application/ui/gallery-input-otp';
import type { InputOTPContext } from '@repo/design-system/ui/input-otp-options';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from '@repo/design-system/ui/native/input-otp';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const digits = (count: number) => globalThis.Array.from({ length: count }, (_, index) => index);

const Demo = Native.component({ ...otpSampleSpec, reads: nativeThemeReads }).make({
  ...otpSampleState,
  view: (h, model) => {
    const lines = otpSampleLines(model);
    const caption = (text: string) =>
      h.text
        .style({
          color: h.reads.theme.fgMuted,
          fontFamily: nativeMetrics.fontFamily,
          fontSize: 14,
          lineHeight: 20,
        })
        .children(text);
    const slots = (otp: InputOTPContext, from: number, to: number) =>
      InputOTPGroup(h).children(
        digits(to - from).map((offset) =>
          InputOTPSlot(h, otp, from + offset).key(`s${from + offset}`),
        ),
      );
    return h.view.style({ flexDirection: 'column', gap: 24 }).children(
      InputOTP(h, {
        key: 'code',
        maxLength: 6,
        value: model.value,
        onChange: (value) => otpSampleMessage.Changed({ value }),
        onComplete: (value) => otpSampleMessage.Completed({ value }),
        attrs: { 'aria-label': 'Verification code' },
        view: (otp) => [slots(otp, 0, 3), InputOTPSeparator(h), slots(otp, 3, 6)],
      }),
      caption(lines.value),
      InputOTP(h, {
        key: 'sign-in',
        maxLength: 6,
        label: otpSignInCopy.label,
        hint: otpSignInCopy.hint,
        groupEvery: 3,
        value: model.signIn,
        status: model.signInStatus,
        errorMessage: otpSignInCopy.errorMessage,
        successMessage: otpSignInCopy.successMessage,
        onChange: (value) => otpSampleMessage.SignInChanged({ value }),
        onComplete: (value) => otpSampleMessage.SignInCompleted({ value }),
      }),
      InputOTP(h, {
        key: 'recovery',
        maxLength: 8,
        mode: 'alphanumeric',
        label: otpSignInCopy.recoveryLabel,
        hint: otpSignInCopy.recoveryHint,
        groupEvery: 4,
        fill: true,
      }),
      InputOTP(h, {
        key: 'pin',
        maxLength: 4,
        pattern: '^[0-9]+$',
        attrs: { 'aria-label': 'PIN' },
        view: (otp) => slots(otp, 0, 4),
      }),
      InputOTP(h, {
        key: 'paste',
        maxLength: 6,
        pasteTransformer: (text) => text.replaceAll(/\D/gu, ''),
        attrs: { 'aria-label': 'Pasted code' },
        view: (otp) => [slots(otp, 0, 3), slots(otp, 3, 6)],
      }),
      InputOTP(h, {
        key: 'plain',
        maxLength: 4,
        pushPasswordManagerStrategy: 'none',
        attrs: { 'aria-label': 'Plain code' },
        view: (otp) => slots(otp, 0, 4),
      }),
      InputOTP(h, {
        key: 'locked',
        maxLength: 4,
        value: '12',
        disabled: true,
        attrs: { 'aria-label': 'Locked code' },
        view: (otp) => slots(otp, 0, 4),
      }),
      InputOTP(h, {
        key: 'checking',
        maxLength: 6,
        value: otpSampleCode,
        label: 'Code under check',
        pending: true,
      }),
      InputOTP(h, {
        key: 'digits',
        maxLength: 6,
        value: model.digits,
        onChange: (value) => otpSampleMessage.TriedDigits({ value }),
        attrs: { 'aria-label': 'Digits only' },
        view: (otp) => slots(otp, 0, 6),
      }),
      caption(lines.digits),
      h.view.style({ flexDirection: 'row', gap: 8 }).children(
        Button(h, {
          label: 'Fill digits',
          variant: 'outline',
          size: 'sm',
          onPress: otpSampleMessage.FilledDigits(),
        }).key('fill'),
        Button(h, {
          label: 'Clear digits',
          variant: 'outline',
          size: 'sm',
          onPress: otpSampleMessage.ClearedDigits(),
        }).key('clear'),
      ),
    );
  },
});

export function galleryInputOtp<M>(h: ThemedH<M>) {
  return { 'input-otp': () => Demo(h, { key: 'gallery-input-otp' }) };
}
