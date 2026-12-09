import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { BlockLoginOptions } from '@repo/design-system/ui/block-login-options';
import {
  BlockLoginMessage as Message,
  LOGIN_CODE_LENGTH,
  blockLoginEmit,
  blockLoginProps,
  blockLoginSpec,
  blockLoginState,
  loginCodeStatus,
  loginLabels,
  loginPending,
} from '@repo/design-system/ui/block-login-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Checkbox } from '@repo/design-system/ui/native/checkbox';
import { InputOTP } from '@repo/design-system/ui/native/input-otp';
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
  loginNativeServerNote,
  loginNativeTextInput,
} from '@repo/design-system/ui/native/internal/block-login-views';
import { Spinner } from '@repo/design-system/ui/native/spinner';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowRight, Building2, KeyRound, ShieldCheck } from 'lucide';

const Control = Native.component({ ...blockLoginSpec, reads: nativeThemeReads }).make({
  ...blockLoginState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { props } = h;
    const l = loginLabels(props);
    const err = (key: string) => model.errors[key];
    const pending = (intent: Parameters<typeof loginPending>[1]) => loginPending(props, intent);
    const serverNote = () => loginNativeServerNote(h, theme, props.error, props.notice);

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

    // A link is 44pt high, as touch needs. While its intent is pending it draws a spinner,
    // reads as busy and takes no press, as web's does.
    const linkBtn = (key: string, label: string, onPress: typeof Message.Type, busy = false) =>
      (busy
        ? h.view
        : Pressable(h, {
            onPress,
            props: { pressedStyle: { opacity: 0.7 } },
          })
      )
        .key(key)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .prop('accessibilityState', { disabled: busy, busy })
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          minHeight: nativeMetrics.spacing * 11,
        })
        .children(
          busy ? Spinner(h, { size: 'sm', label }) : null,
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: 14,
              fontWeight: '600',
              color: busy ? theme.fgMuted : theme.accent,
            })
            .children(label),
        );

    const emailStep = (heading: string) =>
      h.view
        .key('code-email')
        .style({ gap: 0 })
        .children(
          h.text.style(titleText).children(heading),
          h.text.style({ ...ledeText, marginTop: 4 }).children(l.codeLede),
          loginNativeField(
            h,
            theme,
            { label: l.workEmail, error: err('email'), marginTop: 18 },
            loginNativeTextInput(h, 'email', model.email, l.emailPlaceholder),
          ),
          serverNote(),
          loginNativePrimaryBtn(
            h,
            'continue-email',
            l.continue,
            Message.ContinuedEmail(),
            10,
            pending('email'),
          ),
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 16 })
            .children(
              h.view.style({
                flex: 1,
                height: nativeMetrics.hairline,
                backgroundColor: theme.line,
              }),
              h.text.style({ fontSize: 12, color: theme.fgMuted }).children(l.or),
              h.view.style({
                flex: 1,
                height: nativeMetrics.hairline,
                backgroundColor: theme.line,
              }),
            ),
          h.view
            .style({ gap: 8 })
            .children(
              loginNativeMethodBtn(
                h,
                'passkey',
                l.passkey,
                KeyRound,
                Message.UsedPasskey(),
                true,
                pending('passkey'),
              ),
              loginNativeMethodBtn(
                h,
                'work',
                l.workAccount,
                Building2,
                Message.UsedWorkAccount(),
                false,
                pending('workAccount'),
              ),
              loginNativeMethodBtn(
                h,
                'sso',
                l.sso,
                ShieldCheck,
                Message.UsedSso(),
                false,
                pending('sso'),
              ),
            ),
        );

    const codeStep = () => {
      const check = loginCodeStatus(props, model);
      return h.view
        .key('code-code')
        .style({ gap: 0 })
        .children(
          h.text.style(titleText).children(l.checkTitle),
          h.text
            .style({ ...ledeText, marginTop: 4 })
            .children(`${l.checkLede} ${props.codeSentTo ?? ''}. ${l.checkLedeEnd}`),
          h.view.style({ marginTop: 16 }).children(
            InputOTP(h, {
              key: 'login-otp',
              maxLength: LOGIN_CODE_LENGTH,
              mode: 'numeric',
              groupEvery: 3,
              label: l.codeLabel,
              autoFocus: true,
              fill: true,
              value: model.code,
              status: check.status,
              errorMessage: check.message,
              pending: pending('code'),
              labels: { pending: l.checking },
              onChange: (value: string) => Message.CodeEdited({ value }),
              onComplete: (value: string) => Message.VerifiedCode({ value }),
            }),
          ),
          serverNote(),
          loginNativePrimaryBtn(
            h,
            'verify-code',
            l.verify,
            Message.VerifiedCode({ value: null }),
            14,
            pending('code'),
            ArrowRight,
          ),
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: 16,
            })
            .children(
              linkBtn('change-email', l.changeEmail, Message.ChangedEmail()),
              props.resendInSeconds > 0
                ? h.text
                    .key('resend-wait')
                    .style({ ...ledeText, fontVariant: ['tabular-nums'] })
                    .children(`${l.resendIn} ${props.resendInSeconds} ${l.seconds}`)
                : linkBtn('resend-now', l.resend, Message.ResentCode(), pending('resend')),
            ),
        );
    };

    const codeFlow = (heading: string) => {
      if (props.done) {
        return loginNativeDoneView(h, theme, 'code', l.doneTitle, l.doneLede);
      }
      return props.codeSentTo === undefined ? emailStep(heading) : codeStep();
    };

    const passwordFlow = () =>
      props.done
        ? loginNativeDoneView(h, theme, 'password', l.doneTitle, l.doneLede)
        : h.view
            .key('password-form')
            .style({ gap: 0 })
            .children(
              h.view
                .style({ alignItems: 'center', gap: 4 })
                .children(
                  loginNativeLogoTile(theme, h),
                  h.text.style({ ...titleText, marginTop: 16 }).children(l.passwordTitle),
                  h.text.style({ ...ledeText, textAlign: 'center' }).children(l.passwordLede),
                ),
              loginNativeField(
                h,
                theme,
                { label: l.email, error: err('pwEmail'), marginTop: 18 },
                loginNativeTextInput(h, 'pwEmail', model.pwEmail, l.emailPlaceholder),
              ),
              loginNativeField(
                h,
                theme,
                { label: l.password, error: err('pw'), marginTop: 8 },
                loginNativePasswordInput(h, theme, 'pw', model.pw, model.showPw, 'showPw', l),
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
                    label: l.keepSignedIn,
                    checked: model.keep,
                    onCheckedChange: (on) => Message.Flagged({ field: 'keep', on }),
                  }),
                  linkBtn('forgot-pw', l.forgot, Message.ForgotPassword(), pending('reset')),
                ),
              serverNote(),
              loginNativePrimaryBtn(
                h,
                'submit-pw',
                l.signIn,
                Message.SubmittedPassword(),
                12,
                pending('password'),
              ),
            );

    const signupFlow = () =>
      props.done
        ? loginNativeDoneView(h, theme, 'signup', l.signupDoneTitle, l.signupDoneLede)
        : loginNativeSignupFlow(h, theme, model, l, pending('signup'), props);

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
                    .children(props.brandName),
                ),
              loginNativeCalendarArt(h, theme),
              codeFlow(l.codeTitle),
            );
        }
        case 'immersive': {
          return h.view
            .style({
              position: 'relative',
              overflow: 'hidden',
              backgroundColor: theme.bg,
              padding: 20,
            })
            .children(
              loginNativeImmersiveArt(theme),
              h.view
                .style({
                  borderRadius: 12,
                  borderWidth: nativeMetrics.hairline,
                  borderStyle: 'solid',
                  borderColor: theme.line,
                  backgroundColor: theme.surface,
                  padding: 20,
                })
                .children(codeFlow(l.codeTitle)),
            );
        }
        case 'signup': {
          return h.view.style({ padding: 20 }).children(signupFlow());
        }
        default: {
          return h.view.style({ padding: 20 }).children(codeFlow(l.codeTitle));
        }
      }
    };

    return h.view.style(chrome.card.view).children(body(props.layout));
  },
});

/**
 * Sign-in and sign-up forms in five layouts: an emailed code (plain, beside
 * art, or over art), a password, and sign up. The block checks an address's
 * shape and a password's length, and sends each intent for the caller to answer.
 */
export function BlockLogin<M>(h: ThemedH<M>, options: BlockLoginOptions<M> = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: blockLoginProps(options),
    onEmit: blockLoginEmit(options),
  });
}
