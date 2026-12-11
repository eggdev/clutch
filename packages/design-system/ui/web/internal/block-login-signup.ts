import type { BlockLoginLabels } from '@repo/design-system/ui/block-login-options';
import { BlockLoginMessage as Message } from '@repo/design-system/ui/block-login-state';
import type { BlockLoginModel } from '@repo/design-system/ui/block-login-state';
import { button } from '@repo/design-system/ui/web/button';
import { checkbox } from '@repo/design-system/ui/web/checkbox';
import {
  loginCss,
  loginField,
  loginLede,
  loginPasswordInput,
  loginServerNote,
  loginTextInput,
  loginTitle,
} from '@repo/design-system/ui/web/internal/block-login-views';
import type { LoginH } from '@repo/design-system/ui/web/internal/block-login-views';
import { blockLoginWeb as web } from '@repo/design-system/ui/web/internal/block-login.stylex';

/** The sign-up form: the server's answer shows under the terms, above the submit button. */
export function loginSignupFlow(
  h: LoginH,
  model: BlockLoginModel,
  l: BlockLoginLabels,
  pending: boolean,
  server: { readonly error: string; readonly notice: string },
) {
  const err = (key: string) => model.errors[key];
  return h.form
    .key('signup-form')
    .class(loginCss(web.colForm))
    .attr('novalidate', '')
    .on('submit', Message.SubmittedSignup(), { preventDefault: true })
    .children(
      loginTitle(h, l.signupTitle),
      loginLede(h, l.signupLede),
      h.div.class(loginCss(web.nameGrid)).children(
        loginField(
          h,
          { id: h.id('login-su-name'), label: l.name, error: err('suName') },
          loginTextInput(h, model, h.id('login-su-name'), 'suName', model.suName, {
            type: 'text',
            name: 'name',
            autocomplete: 'name',
          }),
        ),
        loginField(
          h,
          { id: h.id('login-su-clinic'), label: l.organization, note: l.optional },
          loginTextInput(h, model, h.id('login-su-clinic'), 'suClinic', model.suClinic, {
            type: 'text',
            name: 'organization',
            autocomplete: 'organization',
          }),
        ),
      ),
      loginField(
        h,
        {
          id: h.id('login-su-email'),
          label: l.workEmail,
          error: err('suEmail'),
          extra: web.fieldMt35,
        },
        loginTextInput(h, model, h.id('login-su-email'), 'suEmail', model.suEmail, {
          type: 'email',
          name: 'email',
          autocomplete: 'email',
          inputmode: 'email',
          placeholder: l.emailPlaceholder,
        }),
      ),
      loginField(
        h,
        {
          id: h.id('login-su-pw'),
          label: l.password,
          error: err('suPw'),
          hint: l.passwordHint,
          extra: web.fieldMt35,
        },
        loginPasswordInput(
          h,
          model,
          h.id('login-su-pw'),
          'suPw',
          model.suPw,
          model.suShow,
          'suShow',
          'new-password',
          l,
        ),
      ),
      h.div.class(loginCss(web.acceptRow)).children(
        checkbox(h, {
          key: 'login-su-accept',
          id: h.id('login-su-accept'),
          checked: model.suAccept,
          attrs: {
            ...(err('suAccept') === undefined ? {} : { 'aria-invalid': 'true' }),
            'aria-describedby': h.id('login-su-accept-message'),
          },
          onCheckedChange: (on) => Message.Flagged({ field: 'suAccept', on }),
        }),
        h.label
          .attr('for', h.id('login-su-accept'))
          .class(loginCss(web.acceptLabel))
          .children(l.accept),
      ),
      h.p
        .class(loginCss(web.fieldMsg, err('suAccept') !== undefined && web.fieldError))
        .attr('id', h.id('login-su-accept-message'))
        .attr('role', err('suAccept') === undefined ? undefined : 'alert')
        .children(err('suAccept') ?? ''),
      loginServerNote(h, 'signup', server.error, server.notice),
      button(h, {
        variant: 'primary',
        loading: pending,
        onPress: Message.SubmittedSignup(),
        className: loginCss(web.submitBtnMt2),
      }).children(l.createAccount),
    );
}
