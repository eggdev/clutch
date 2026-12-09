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
import { Button } from '@repo/design-system/ui/web/button';
import { Checkbox } from '@repo/design-system/ui/web/checkbox';
import { Icon } from '@repo/design-system/ui/web/icon';
import { InputOTP } from '@repo/design-system/ui/web/input-otp';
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
  loginServerNote,
  loginTextInput,
  loginTitle,
} from '@repo/design-system/ui/web/internal/block-login-views';
import { blockLoginWeb as web } from '@repo/design-system/ui/web/internal/block-login.stylex';
import type * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowRight, Building2, KeyRound, ShieldCheck } from 'lucide';

const Control = Html.component(blockLoginSpec).make({
  ...blockLoginState,
  view: (h, model) => {
    const { props } = h;
    const l = loginLabels(props);
    const err = (key: string) => model.errors[key];
    const pending = (intent: Parameters<typeof loginPending>[1]) => loginPending(props, intent);
    const serverNote = (key: string) => loginServerNote(h, key, props.error, props.notice);

    const emailStep = (heading: string) =>
      h.form
        .key('code-email')
        .class(loginCss(web.colForm))
        .attr('novalidate', '')
        .on('submit', Message.ContinuedEmail(), { preventDefault: true })
        .children(
          loginTitle(h, heading),
          loginLede(h, l.codeLede),
          loginField(
            h,
            {
              id: h.id('login-email'),
              label: l.workEmail,
              error: err('email'),
              extra: web.fieldMt5,
            },
            loginTextInput(h, model, h.id('login-email'), 'email', model.email, {
              type: 'email',
              name: 'email',
              autocomplete: 'email',
              inputmode: 'email',
              placeholder: l.emailPlaceholder,
            }),
          ),
          serverNote('email'),
          Button(h, {
            variant: 'primary',
            loading: pending('email'),
            onPress: Message.ContinuedEmail(),
            className: loginCss(web.submitBtn),
          }).children(l.continue),
          loginOrDivider(h, l.or),
          h.div
            .class(loginCss(web.methods))
            .children(
              loginMethodButton(
                h,
                'passkey',
                l.passkey,
                KeyRound,
                Message.UsedPasskey(),
                true,
                pending('passkey'),
              ),
              loginMethodButton(
                h,
                'work',
                l.workAccount,
                Building2,
                Message.UsedWorkAccount(),
                false,
                pending('workAccount'),
              ),
              loginMethodButton(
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
      return h.form
        .key('code-code')
        .class(loginCss(web.colForm))
        .on('submit', Message.VerifiedCode({ value: null }), { preventDefault: true })
        .children(
          loginTitle(h, l.checkTitle, undefined, false),
          h.p
            .class(loginCss(web.lede))
            .children(
              `${l.checkLede} `,
              h.strong.class(loginCss(web.ledeStrong)).children(props.codeSentTo ?? ''),
              `. ${l.checkLedeEnd}`,
            ),
          h.div.class(loginCss(web.fieldMt5)).children(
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
          serverNote('code'),
          Button(h, {
            variant: 'primary',
            loading: pending('code'),
            onPress: Message.VerifiedCode({ value: null }),
            className: loginCss(web.submitBtnMt4),
          }).children(Icon(h, { icon: ArrowRight, size: 16 }), l.verify),
          h.div.class(loginCss(web.codeFooter)).children(
            Button(h, {
              variant: 'link',
              onPress: Message.ChangedEmail(),
              className: loginCss(web.linkBtn),
            }).children(l.changeEmail),
            loginResendControl(h, props.resendInSeconds, l, pending('resend')),
          ),
        );
    };

    const codeFlow = (heading: string) => {
      if (props.done) {
        return loginDoneView(h, 'code', l.doneTitle, l.doneLede);
      }
      return props.codeSentTo === undefined ? emailStep(heading) : codeStep();
    };

    const passwordFlow = () =>
      props.done
        ? loginDoneView(h, 'password', l.doneTitle, l.doneLede)
        : h.form
            .key('password-form')
            .class(loginCss(web.colForm))
            .attr('novalidate', '')
            .on('submit', Message.SubmittedPassword(), { preventDefault: true })
            .children(
              h.div
                .class(loginCss(web.centredHeader))
                .children(
                  loginLogoTile(h),
                  loginTitle(h, l.passwordTitle, web.titleMt6),
                  loginLede(h, l.passwordLede),
                ),
              loginField(
                h,
                {
                  id: h.id('login-pw-email'),
                  label: l.email,
                  error: err('pwEmail'),
                  extra: web.fieldMt5,
                },
                loginTextInput(h, model, h.id('login-pw-email'), 'pwEmail', model.pwEmail, {
                  type: 'email',
                  name: 'email',
                  autocomplete: 'username',
                  inputmode: 'email',
                  placeholder: l.emailPlaceholder,
                }),
              ),
              loginField(
                h,
                { id: h.id('login-pw'), label: l.password, error: err('pw'), extra: web.fieldMt35 },
                loginPasswordInput(
                  h,
                  model,
                  h.id('login-pw'),
                  'pw',
                  model.pw,
                  model.showPw,
                  'showPw',
                  'current-password',
                  l,
                ),
              ),
              h.div.class(loginCss(web.keepRow)).children(
                h.div.class(loginCss(web.checkRow)).children(
                  Checkbox(h, {
                    key: 'login-keep',
                    id: h.id('login-keep'),
                    checked: model.keep,
                    onCheckedChange: (on) => Message.Flagged({ field: 'keep', on }),
                  }),
                  h.label
                    .attr('for', h.id('login-keep'))
                    .class(loginCss(web.checkLabel))
                    .children(l.keepSignedIn),
                ),
                Button(h, {
                  variant: 'link',
                  loading: pending('reset'),
                  onPress: Message.ForgotPassword(),
                  className: loginCss(web.linkBtn),
                }).children(l.forgot),
              ),
              serverNote('password'),
              Button(h, {
                variant: 'primary',
                loading: pending('password'),
                onPress: Message.SubmittedPassword(),
                className: loginCss(web.submitBtnMt3),
              }).children(l.signIn),
            );

    const signupFlow = () =>
      props.done
        ? loginDoneView(h, 'signup', l.signupDoneTitle, l.signupDoneLede)
        : loginSignupFlow(h, model, l, pending('signup'), props);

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
              h.div
                .class(loginCss(web.splitBrand))
                .children(loginLogoTile(h, true), props.brandName),
              loginCalendarArt(h),
              props.quoteText === ''
                ? ''
                : h.figure
                    .class(loginCss(web.splitQuote))
                    .children(
                      h.blockquote.class(loginCss(web.splitQuoteText)).children(props.quoteText),
                      h.figcaption.class(loginCss(web.splitQuoteCap)).children(props.quoteCaption),
                    ),
            ),
          h.div
            .class(loginCss(web.splitRight))
            .children(h.div.class(loginCss(web.splitFormBox)).children(codeFlow(l.codeTitle))),
        );

    const immersiveBody = () =>
      h.div
        .class(loginCss(web.immersiveWrap))
        .children(
          loginImmersiveArt(h),
          h.div.class(loginCss(web.immersiveCard)).children(codeFlow(l.codeTitle)),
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
          return column(web.colCode, codeFlow(l.codeTitle));
        }
      }
    };

    return h.section
      .class(loginCss(web.card), props.className)
      .attr('aria-label', props.layout === 'signup' ? l.signupTitle : l.signIn)
      .onMount(loginFocusTitle({ seq: model.focusSeq }))
      .children(body(props.layout));
  },
});

/**
 * Sign-in and sign-up forms in five layouts: an emailed code (plain, beside
 * art, or over art), a password, and sign up. The block checks an address's
 * shape and a password's length, and sends each intent for the caller to answer.
 */
export function BlockLogin<M>(h: Html.H<M>, options: BlockLoginOptions<M> = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: blockLoginProps(options),
    onEmit: blockLoginEmit(options),
  });
}
