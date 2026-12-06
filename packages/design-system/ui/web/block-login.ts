import { LOGIN_LAYOUTS } from '@repo/design-system/ui/block-login-data';
import type { BlockLoginOptions } from '@repo/design-system/ui/block-login-options';
import {
  BlockLoginMessage as Message,
  blockLoginSpec,
  blockLoginState,
} from '@repo/design-system/ui/block-login-state';
import { Button } from '@repo/design-system/ui/web/button';
import { Checkbox } from '@repo/design-system/ui/web/checkbox';
import { Icon } from '@repo/design-system/ui/web/icon';
import { loginFocusTitle } from '@repo/design-system/ui/web/internal/block-login-mount';
import { loginSignupFlow } from '@repo/design-system/ui/web/internal/block-login-signup';
import {
  loginCalendarArt,
  loginCss,
  loginDoneView,
  loginField,
  loginImmersiveArt,
  loginLede,
  loginLogoTile,
  loginMethodButton,
  loginOrDivider,
  loginPasswordInput,
  loginResendControl,
  loginTextInput,
  loginTitle,
} from '@repo/design-system/ui/web/internal/block-login-views';
import { blockLoginWeb as web } from '@repo/design-system/ui/web/internal/block-login.stylex';
import { IxOtpInput } from '@repo/design-system/ui/web/ix-otp-input';
import { Tabs } from '@repo/design-system/ui/web/tabs';
import type * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowRight, Building2, KeyRound, ShieldCheck } from 'lucide';

const Control = Html.component(blockLoginSpec).make({
  ...blockLoginState,
  view: (h, model) => {
    const err = (key: string) => model.errors[key];

    const emailStep = (heading: string) =>
      h.form
        .key('code-email')
        .class(loginCss(web.colForm))
        .attr('novalidate', '')
        .on('submit', Message.ContinuedEmail(), { preventDefault: true })
        .children(
          loginTitle(h, heading),
          loginLede(h, 'We send a six-digit code to your work email. No password to remember.'),
          loginField(
            h,
            { id: 'login-email', label: 'Work email', error: err('email'), extra: web.fieldMt5 },
            loginTextInput(h, model, 'login-email', 'email', model.email, {
              type: 'email',
              name: 'email',
              autocomplete: 'email',
              inputmode: 'email',
              placeholder: 'name@yourclinic.org',
            }),
          ),
          Button(h, {
            onPress: Message.ContinuedEmail(),
            className: loginCss(web.submitBtn),
          }).children('Continue'),
          loginOrDivider(h, 'or'),
          h.div
            .class(loginCss(web.methods))
            .children(
              loginMethodButton(
                h,
                'passkey',
                'Sign in with a passkey',
                KeyRound,
                Message.UsedPasskey(),
                true,
              ),
              loginMethodButton(
                h,
                'work',
                'Continue with work account',
                Building2,
                Message.UsedWorkAccount(),
              ),
              loginMethodButton(
                h,
                'sso',
                'Continue with single sign-on',
                ShieldCheck,
                Message.UsedSso(),
              ),
            ),
        );

    const codeStep = () =>
      h.form
        .key('code-code')
        .class(loginCss(web.colForm))
        .on('submit', Message.VerifiedCode({ value: null }), { preventDefault: true })
        .children(
          loginTitle(h, 'Check your email', undefined, false),
          h.p
            .class(loginCss(web.lede))
            .children(
              'We sent a code to ',
              h.strong.class(loginCss(web.ledeStrong)).children(model.email.trim()),
              '. It works for 10 minutes.',
            ),
          h.div.class(loginCss(web.fieldMt5)).children(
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
            ? ''
            : h.p
                .key('notice')
                .class(loginCss(web.notice))
                .attr('role', 'status')
                .children(model.notice),
          Button(h, {
            onPress: Message.VerifiedCode({ value: null }),
            className: loginCss(web.submitBtnMt4),
          }).children(Icon(h, { icon: ArrowRight, size: 16 }), 'Verify and sign in'),
          h.p.class(loginCss(web.sampleHint)).children('Sample code for this demo: 204 816'),
          h.div.class(loginCss(web.codeFooter)).children(
            Button(h, {
              variant: 'link',
              onPress: Message.ChangedEmail(),
              className: loginCss(web.linkBtn),
            }).children('Use a different email'),
            loginResendControl(h, model.cooldown),
          ),
        );

    const codeFlow = (heading: string) => {
      if (model.done['code'] !== undefined) {
        return loginDoneView(
          h,
          'code',
          'You are signed in',
          `Signed in with ${model.done['code']}. Opening today's schedule at Harbour Street.`,
        );
      }
      return model.step === 'code' ? codeStep() : emailStep(heading);
    };

    const passwordFlow = () =>
      model.done['password'] === undefined
        ? h.form
            .key('password-form')
            .class(loginCss(web.colForm))
            .attr('novalidate', '')
            .on('submit', Message.SubmittedPassword(), { preventDefault: true })
            .children(
              h.div
                .class(loginCss(web.centredHeader))
                .children(
                  loginLogoTile(h),
                  loginTitle(h, 'Welcome back', web.titleMt6),
                  loginLede(h, 'Sign in to manage bookings for your clinic.'),
                ),
              loginField(
                h,
                {
                  id: 'login-pw-email',
                  label: 'Email',
                  error: err('pwEmail'),
                  extra: web.fieldMt5,
                },
                loginTextInput(h, model, 'login-pw-email', 'pwEmail', model.pwEmail, {
                  type: 'email',
                  name: 'email',
                  autocomplete: 'username',
                  inputmode: 'email',
                  placeholder: 'name@yourclinic.org',
                }),
              ),
              loginField(
                h,
                { id: 'login-pw', label: 'Password', error: err('pw'), extra: web.fieldMt35 },
                loginPasswordInput(
                  h,
                  model,
                  'login-pw',
                  'pw',
                  model.pw,
                  model.showPw,
                  'showPw',
                  'current-password',
                ),
              ),
              h.div.class(loginCss(web.keepRow)).children(
                h.div.class(loginCss(web.checkRow)).children(
                  Checkbox(h, {
                    key: 'login-keep',
                    id: 'login-keep',
                    checked: model.keep,
                    onCheckedChange: (on) => Message.Flagged({ field: 'keep', on }),
                  }),
                  h.label
                    .attr('for', 'login-keep')
                    .class(loginCss(web.checkLabel))
                    .children('Keep me signed in'),
                ),
                Button(h, {
                  variant: 'link',
                  onPress: Message.ForgotPassword(),
                  className: loginCss(web.linkBtn),
                }).children('Forgot password?'),
              ),
              err('notice') === undefined || err('notice') === ''
                ? ''
                : h.p
                    .key('pw-notice')
                    .class(loginCss(web.notice))
                    .attr('role', 'status')
                    .children(err('notice') ?? ''),
              Button(h, {
                onPress: Message.SubmittedPassword(),
                className: loginCss(web.submitBtnMt3),
              }).children('Sign in'),
              h.p
                .class(loginCss(web.demoHint))
                .children('Demo: a password that starts with "wrong" is refused.'),
            )
        : loginDoneView(
            h,
            'password',
            'You are signed in',
            "Signed in with your password. Opening today's schedule at Harbour Street.",
          );

    const signupFlow = () => loginSignupFlow(h, model);

    const column = (
      colStyle: stylex.StyleXStyles,
      content:
        | ReturnType<typeof codeFlow>
        | ReturnType<typeof passwordFlow>
        | ReturnType<typeof signupFlow>,
      centred = false,
    ) =>
      h.div
        .class(loginCss(web.columnWrap, centred && web.columnWrapCentred))
        .children(h.div.class(loginCss(colStyle)).children(content));

    const splitBody = () =>
      h.div
        .class(loginCss(web.splitGrid))
        .children(
          h.div
            .class(loginCss(web.splitLeft))
            .children(
              h.div.class(loginCss(web.splitBrand)).children(loginLogoTile(h, true), 'Fernhill'),
              loginCalendarArt(h),
              h.figure
                .class(loginCss(web.splitQuote))
                .children(
                  h.blockquote
                    .class(loginCss(web.splitQuoteText))
                    .children(
                      'Our front desk stopped juggling three diaries. Patients book the room and the physio in one go.',
                    ),
                  h.figcaption
                    .class(loginCss(web.splitQuoteCap))
                    .children('Practice manager, Mill Lane Physio'),
                ),
            ),
          h.div
            .class(loginCss(web.splitRight))
            .children(
              h.div.class(loginCss(web.splitFormBox)).children(codeFlow('Sign in to your clinic')),
            ),
        );

    const immersiveBody = () =>
      h.div
        .class(loginCss(web.immersiveWrap))
        .children(
          loginImmersiveArt(h),
          h.div.class(loginCss(web.immersiveCard)).children(codeFlow('Sign in to Fernhill')),
        );

    const body = (layout: string) => {
      switch (layout) {
        case 'centred': {
          return column(web.colCentred, passwordFlow(), true);
        }
        case 'split': {
          return splitBody();
        }
        case 'immersive': {
          return immersiveBody();
        }
        case 'signup': {
          return column(web.colSignup, signupFlow());
        }
        default: {
          return column(web.colCode, codeFlow('Sign in to Fernhill'));
        }
      }
    };

    return h.section
      .class(loginCss(web.card))
      .attr('aria-labelledby', 'login-title')
      .onMount(loginFocusTitle({ seq: model.focusSeq }))
      .children(
        Tabs(h, {
          key: 'login-layouts',
          value: model.layout,
          onValueChange: (layout) => Message.ChoseLayout({ layout }),
          tabs: LOGIN_LAYOUTS.map((l) => ({ value: l.id })),
          view: (t) =>
            t.root().children(
              h.header.class(loginCss(web.header)).children(
                h.h1.attr('id', 'login-title').class(loginCss(web.headerTitle)).children('Sign in'),
                t
                  .list({ className: loginCss(web.tabsList) })
                  .attr('aria-label', 'Layouts')
                  .children(
                    LOGIN_LAYOUTS.map((l) =>
                      t
                        .trigger(l.id, {
                          className: loginCss(
                            web.tabsTrigger,
                            model.layout === l.id && web.tabsTriggerActive,
                          ),
                        })
                        .children(l.label),
                    ),
                  ),
              ),
              LOGIN_LAYOUTS.map(
                (l) =>
                  t.content(l.id, { className: loginCss(web.tabsContent) })?.children(body(l.id)) ??
                  '',
              ),
            ),
        }),
      );
  },
});

export function BlockLogin<M>(h: Html.H<M>, options: BlockLoginOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
