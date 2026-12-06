import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { LOGIN_LAYOUTS } from '@repo/design-system/ui/block-login-data';
import type { BlockLoginOptions } from '@repo/design-system/ui/block-login-options';
import {
  BlockLoginMessage as Message,
  blockLoginSpec,
  blockLoginState,
} from '@repo/design-system/ui/block-login-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Checkbox } from '@repo/design-system/ui/native/checkbox';
import { loginNativeSignupFlow } from '@repo/design-system/ui/native/internal/block-login-signup';
import {
  loginNativeCalendarArt,
  loginNativeDoneView,
  loginNativeField,
  loginNativeImmersiveArt,
  loginNativeLogoTile,
  loginNativeMethodBtn,
  loginNativePasswordInput,
  loginNativePrimaryBtn,
  loginNativeTextInput,
} from '@repo/design-system/ui/native/internal/block-login-views';
import { IxOtpInput } from '@repo/design-system/ui/native/ix-otp-input';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { Tabs } from '@repo/design-system/ui/native/tabs';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowRight, Building2, KeyRound, ShieldCheck } from 'lucide';

const Control = Native.component({ ...blockLoginSpec, reads: nativeThemeReads }).make({
  ...blockLoginState,
  view: (h: ThemedH<typeof Message.Type>, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const err = (key: string) => model.errors[key];

    const titleText = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 18,
      lineHeight: 26,
      fontWeight: '500' as const,
      color: theme.fg,
    };
    const ledeText = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fgMuted,
    };

    const linkBtn = (key: string, label: string, onPress: typeof Message.Type) =>
      Pressable(h, {
        onPress,
        props: { pressedStyle: { opacity: 0.7 } },
      })
        .key(key)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .children(
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: 14,
              fontWeight: '600',
              color: theme.accent,
            })
            .children(label),
        );

    const emailStep = (heading: string) =>
      h.view
        .key('code-email')
        .style({ gap: 0 })
        .children(
          h.text.style(titleText).children(heading),
          h.text
            .style({ ...ledeText, marginTop: 4 })
            .children('We send a six-digit code to your work email. No password to remember.'),
          loginNativeField(
            h,
            theme,
            { label: 'Work email', error: err('email'), marginTop: 18 },
            loginNativeTextInput(h, 'email', model.email, 'name@yourclinic.org'),
          ),
          loginNativePrimaryBtn(
            h,
            theme,
            'continue-email',
            'Continue',
            Message.ContinuedEmail(),
            10,
          ),
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 16 })
            .children(
              h.view.style({ flex: 1, height: 1, backgroundColor: theme.line }),
              h.text.style({ fontSize: 12, color: theme.fgMuted }).children('or'),
              h.view.style({ flex: 1, height: 1, backgroundColor: theme.line }),
            ),
          h.view
            .style({ gap: 8 })
            .children(
              loginNativeMethodBtn(
                h,
                theme,
                'passkey',
                'Sign in with a passkey',
                KeyRound,
                Message.UsedPasskey(),
                true,
              ),
              loginNativeMethodBtn(
                h,
                theme,
                'work',
                'Continue with work account',
                Building2,
                Message.UsedWorkAccount(),
              ),
              loginNativeMethodBtn(
                h,
                theme,
                'sso',
                'Continue with single sign-on',
                ShieldCheck,
                Message.UsedSso(),
              ),
            ),
        );

    const codeStep = () =>
      h.view
        .key('code-code')
        .style({ gap: 0 })
        .children(
          h.text.style(titleText).children('Check your email'),
          h.text
            .style({ ...ledeText, marginTop: 4 })
            .children(`We sent a code to ${model.email.trim()}. It works for 10 minutes.`),
          h.view.style({ marginTop: 16 }).children(
            IxOtpInput(h, {
              key: 'login-otp',
              label: 'Six-digit code',
              autoFocus: true,
              fill: true,
              clearToken: model.clearToken,
              status: err('code') === undefined ? 'idle' : 'error',
              errorMessage: err('code') ?? '',
              onChange: (value: string) => Message.CodeEdited({ value }),
              onComplete: (value: string) => Message.VerifiedCode({ value }),
            }),
          ),
          model.notice === null
            ? null
            : h.text
                .key('notice')
                .prop('role', 'status')
                .style({ fontSize: 12, color: theme.successFg, marginTop: 10 })
                .children(model.notice),
          loginNativePrimaryBtn(
            h,
            theme,
            'verify-code',
            'Verify and sign in',
            Message.VerifiedCode({ value: null }),
            14,
            ArrowRight,
          ),
          h.text
            .style({ ...ledeText, marginTop: 14 })
            .children('Sample code for this demo: 204 816'),
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: 16,
            })
            .children(
              linkBtn('change-email', 'Use a different email', Message.ChangedEmail()),
              model.cooldown > 0
                ? h.text
                    .key('resend-wait')
                    .style({ ...ledeText, fontVariant: ['tabular-nums'] })
                    .children(`Resend in ${model.cooldown} s`)
                : linkBtn('resend-now', 'Resend code', Message.ResentCode()),
            ),
        );

    const codeFlow = (heading: string) => {
      if (model.done['code'] !== undefined) {
        return loginNativeDoneView(
          h,
          theme,
          'code',
          'You are signed in',
          `Signed in with ${model.done['code']}. Opening today's schedule at Harbour Street.`,
        );
      }
      return model.step === 'code' ? codeStep() : emailStep(heading);
    };

    const passwordFlow = () =>
      model.done['password'] === undefined
        ? h.view
            .key('password-form')
            .style({ gap: 0 })
            .children(
              h.view
                .style({ alignItems: 'center', gap: 4 })
                .children(
                  loginNativeLogoTile(theme, h),
                  h.text.style({ ...titleText, marginTop: 16 }).children('Welcome back'),
                  h.text
                    .style({ ...ledeText, textAlign: 'center' })
                    .children('Sign in to manage bookings for your clinic.'),
                ),
              loginNativeField(
                h,
                theme,
                { label: 'Email', error: err('pwEmail'), marginTop: 18 },
                loginNativeTextInput(h, 'pwEmail', model.pwEmail, 'name@yourclinic.org'),
              ),
              loginNativeField(
                h,
                theme,
                { label: 'Password', error: err('pw'), marginTop: 8 },
                loginNativePasswordInput(h, theme, model, 'pw', model.pw, model.showPw, 'showPw'),
              ),
              h.view
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: 8,
                })
                .children(
                  Checkbox(h, {
                    key: 'login-keep',
                    label: 'Keep me signed in',
                    checked: model.keep,
                    onCheckedChange: (on) => Message.Flagged({ field: 'keep', on }),
                  }),
                  linkBtn('forgot-pw', 'Forgot password?', Message.ForgotPassword()),
                ),
              err('notice') === undefined || err('notice') === ''
                ? null
                : h.text
                    .key('pw-notice')
                    .prop('role', 'status')
                    .style({ fontSize: 12, color: theme.successFg, marginTop: 10 })
                    .children(err('notice') ?? ''),
              loginNativePrimaryBtn(
                h,
                theme,
                'submit-pw',
                'Sign in',
                Message.SubmittedPassword(),
                12,
              ),
              h.text
                .style({ fontSize: 12, color: theme.fgMuted, textAlign: 'center', marginTop: 12 })
                .children('Demo: a password that starts with "wrong" is refused.'),
            )
        : loginNativeDoneView(
            h,
            theme,
            'password',
            'You are signed in',
            "Signed in with your password. Opening today's schedule at Harbour Street.",
          );

    const signupFlow = () => loginNativeSignupFlow(h, theme, model);

    const body = (layout: string) => {
      switch (layout) {
        case 'centred': {
          return h.view.style({ padding: 20 }).children(passwordFlow());
        }
        case 'split': {
          return h.view
            .style({ padding: 20, gap: 16 })
            .children(
              h.view
                .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
                .children(
                  loginNativeLogoTile(theme, h, true),
                  h.text
                    .style({ fontSize: 14, fontWeight: '600', color: theme.fg })
                    .children('Fernhill'),
                ),
              loginNativeCalendarArt(h, theme),
              codeFlow('Sign in to your clinic'),
            );
        }
        case 'immersive': {
          return h.view
            .style({
              position: 'relative',
              overflow: 'hidden',
              backgroundColor: '#1e293b',
              padding: 20,
            })
            .children(
              loginNativeImmersiveArt(),
              h.view
                .style({
                  borderRadius: 12,
                  borderWidth: 1,
                  borderStyle: 'solid',
                  borderColor: theme.line,
                  backgroundColor: theme.surface,
                  padding: 20,
                })
                .children(codeFlow('Sign in to Fernhill')),
            );
        }
        case 'signup': {
          return h.view.style({ padding: 20 }).children(signupFlow());
        }
        default: {
          return h.view.style({ padding: 20 }).children(codeFlow('Sign in to Fernhill'));
        }
      }
    };

    return h.view.style(chrome.card.view).children(
      Tabs(h, {
        key: 'login-layouts',
        value: model.layout,
        onValueChange: (layout) => Message.ChoseLayout({ layout }),
        tabs: LOGIN_LAYOUTS.map((l) => ({ value: l.id })),
        view: (t) =>
          t.root().children(
            h.view
              .style({
                ...chrome.header.view,
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: 10,
              })
              .children(
                h.text
                  .prop('accessibilityRole', 'header')
                  .style(chrome.title.text)
                  .children('Sign in'),
                t
                  .list({ props: { accessibilityLabel: 'Layouts' } })
                  .children(LOGIN_LAYOUTS.map((l) => t.trigger(l.id).children(l.label))),
              ),
            LOGIN_LAYOUTS.map((l) => t.content(l.id)?.children(body(l.id)) ?? null),
          ),
      }),
    );
  },
});

export function BlockLogin<M>(h: ThemedH<M>, options: BlockLoginOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
