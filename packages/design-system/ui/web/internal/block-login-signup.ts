import { BlockLoginMessage as Message } from '@repo/design-system/ui/block-login-state';
import type { BlockLoginModel } from '@repo/design-system/ui/block-login-state';
import { Button } from '@repo/design-system/ui/web/button';
import { Checkbox } from '@repo/design-system/ui/web/checkbox';
import {
  loginCss,
  loginDoneView,
  loginField,
  loginLede,
  loginPasswordInput,
  loginTextInput,
  loginTitle,
} from '@repo/design-system/ui/web/internal/block-login-views';
import type { LoginH } from '@repo/design-system/ui/web/internal/block-login-views';
import { blockLoginWeb as web } from '@repo/design-system/ui/web/internal/block-login.stylex';

export function loginSignupFlow(h: LoginH, model: BlockLoginModel) {
  const err = (key: string) => model.errors[key];
  if (model.done['signup'] !== undefined) {
    return loginDoneView(
      h,
      'signup',
      'Your account is ready',
      `Welcome to Fernhill${model.suName.trim() === '' ? '' : `, ${model.suName.trim()}`}. We sent a confirmation to ${model.suEmail.trim()}.`,
    );
  }
  return h.form
    .key('signup-form')
    .class(loginCss(web.colForm))
    .attr('novalidate', '')
    .on('submit', Message.SubmittedSignup(), { preventDefault: true })
    .children(
      loginTitle(h, 'Create your Fernhill account'),
      loginLede(h, 'Free for 14 days. Bring your rooms and your team later.'),
      h.div.class(loginCss(web.nameGrid)).children(
        loginField(
          h,
          { id: 'login-su-name', label: 'Your name', error: err('suName') },
          loginTextInput(h, model, 'login-su-name', 'suName', model.suName, {
            type: 'text',
            name: 'name',
            autocomplete: 'name',
          }),
        ),
        loginField(
          h,
          { id: 'login-su-clinic', label: 'Clinic name', note: '(optional)' },
          loginTextInput(h, model, 'login-su-clinic', 'suClinic', model.suClinic, {
            type: 'text',
            name: 'organization',
            autocomplete: 'organization',
          }),
        ),
      ),
      loginField(
        h,
        { id: 'login-su-email', label: 'Work email', error: err('suEmail'), extra: web.fieldMt35 },
        loginTextInput(h, model, 'login-su-email', 'suEmail', model.suEmail, {
          type: 'email',
          name: 'email',
          autocomplete: 'email',
          inputmode: 'email',
          placeholder: 'name@yourclinic.org',
        }),
      ),
      loginField(
        h,
        {
          id: 'login-su-pw',
          label: 'Password',
          error: err('suPw'),
          hint: 'At least 8 characters. Mix in capitals, digits or symbols.',
          extra: web.fieldMt35,
        },
        loginPasswordInput(
          h,
          model,
          'login-su-pw',
          'suPw',
          model.suPw,
          model.suShow,
          'suShow',
          'new-password',
        ),
      ),
      h.div.class(loginCss(web.acceptRow)).children(
        Checkbox(h, {
          key: 'login-su-accept',
          id: 'login-su-accept',
          checked: model.suAccept,
          attrs: {
            ...(err('suAccept') === undefined ? {} : { 'aria-invalid': 'true' }),
            'aria-describedby': 'login-su-accept-message',
          },
          onCheckedChange: (on) => Message.Flagged({ field: 'suAccept', on }),
        }),
        h.label
          .attr('for', 'login-su-accept')
          .class(loginCss(web.acceptLabel))
          .children('I accept the terms of service and the data processing agreement.'),
      ),
      h.p
        .class(loginCss(web.fieldMsg, err('suAccept') !== undefined && web.fieldError))
        .attr('id', 'login-su-accept-message')
        .attr('role', err('suAccept') === undefined ? undefined : 'alert')
        .children(err('suAccept') ?? ''),
      Button(h, {
        onPress: Message.SubmittedSignup(),
        className: loginCss(web.submitBtnMt2),
      }).children('Create account'),
    );
}
