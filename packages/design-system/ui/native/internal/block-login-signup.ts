import { BlockLoginMessage as Message } from '@repo/design-system/ui/block-login-state';
import type { BlockLoginModel } from '@repo/design-system/ui/block-login-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { Checkbox } from '@repo/design-system/ui/native/checkbox';
import {
  loginNativeDoneView,
  loginNativeField,
  loginNativePasswordInput,
  loginNativePrimaryBtn,
  loginNativeTextInput,
} from '@repo/design-system/ui/native/internal/block-login-views';
import type { LoginNativeH } from '@repo/design-system/ui/native/internal/block-login-views';

export function loginNativeSignupFlow(
  h: LoginNativeH,
  theme: NativePalette,
  model: BlockLoginModel,
) {
  const err = (key: string) => model.errors[key];
  if (model.done['signup'] !== undefined) {
    return loginNativeDoneView(
      h,
      theme,
      'signup',
      'Your account is ready',
      `Welcome to Fernhill${model.suName.trim() === '' ? '' : `, ${model.suName.trim()}`}. We sent a confirmation to ${model.suEmail.trim()}.`,
    );
  }
  return h.view
    .key('signup-form')
    .style({ gap: 0 })
    .children(
      h.text
        .style({
          fontFamily: nativeMetrics.fontFamily,
          fontSize: 18,
          lineHeight: 26,
          fontWeight: '500',
          color: theme.fg,
        })
        .children('Create your Fernhill account'),
      h.text
        .style({
          fontFamily: nativeMetrics.fontFamily,
          fontSize: 14,
          lineHeight: 20,
          color: theme.fgMuted,
          marginTop: 4,
        })
        .children('Free for 14 days. Bring your rooms and your team later.'),
      h.view
        .style({ flexDirection: 'row', gap: 12, marginTop: 16 })
        .children(
          h.view
            .style({ flex: 1 })
            .children(
              loginNativeField(
                h,
                theme,
                { label: 'Your name', error: err('suName') },
                loginNativeTextInput(h, 'suName', model.suName),
              ),
            ),
          h.view
            .style({ flex: 1 })
            .children(
              loginNativeField(
                h,
                theme,
                { label: 'Clinic name', note: '(optional)' },
                loginNativeTextInput(h, 'suClinic', model.suClinic),
              ),
            ),
        ),
      loginNativeField(
        h,
        theme,
        { label: 'Work email', error: err('suEmail'), marginTop: 6 },
        loginNativeTextInput(h, 'suEmail', model.suEmail, 'name@yourclinic.org'),
      ),
      loginNativeField(
        h,
        theme,
        {
          label: 'Password',
          error: err('suPw'),
          hint: 'At least 8 characters. Mix in capitals, digits or symbols.',
          marginTop: 6,
        },
        loginNativePasswordInput(h, theme, model, 'suPw', model.suPw, model.suShow, 'suShow'),
      ),
      h.view.style({ marginTop: 6 }).children(
        Checkbox(h, {
          key: 'login-su-accept',
          label: 'I accept the terms of service and the data processing agreement.',
          checked: model.suAccept,
          onCheckedChange: (on) => Message.Flagged({ field: 'suAccept', on }),
        }),
      ),
      h.text
        .style({ minHeight: 16, fontSize: 12, color: theme.errorFg, marginTop: 4 })
        .children(err('suAccept') ?? ''),
      loginNativePrimaryBtn(
        h,
        theme,
        'submit-signup',
        'Create account',
        Message.SubmittedSignup(),
        8,
      ),
    );
}
