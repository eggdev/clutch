import * as Native from '@effect/ui-native/Native';
import {
  LOGIN_LAYOUTS,
  LoginIntent as Intent,
  loginBrand,
  loginInitial,
  loginPendingOf,
  loginSample as sample,
} from '@repo/application/ui/gallery-block-login';
import { blockLogin } from '@repo/design-system/ui/native/block-login';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

import { blockStates } from '@/src/gallery-block-states';

const Live = Native.component({ ...sample.spec, reads: nativeThemeReads }).make({
  ...sample.state,
  view: (h, model) => {
    const { data } = model;
    return blockLogin(h, {
      key: `login-${data.layout}`,
      layout: data.layout,
      ...loginBrand,
      ...(data.codeSentTo === null ? {} : { codeSentTo: data.codeSentTo }),
      codeStatus: data.codeStatus,
      codeError: data.codeError,
      resendInSeconds: data.resendIn,
      error: data.error,
      notice: data.notice,
      done: data.done,
      pending: loginPendingOf(model),
      onSubmitEmail: (email) => sample.ask(Intent.SubmitEmail({ email })),
      onVerifyCode: ({ email, code }) => sample.ask(Intent.VerifyCode({ email, code })),
      onResendCode: (email) => sample.ask(Intent.ResendCode({ email })),
      onChangeEmail: () => sample.ask(Intent.ChangeEmail()),
      onPasskey: () => sample.ask(Intent.Passkey()),
      onWorkAccount: () => sample.ask(Intent.WorkAccount()),
      onSso: (email) => sample.ask(Intent.Sso({ email })),
      onSubmitPassword: ({ email, password }) =>
        sample.ask(Intent.SubmitPassword({ email, password })),
      onForgotPassword: (email) => sample.ask(Intent.ForgotPassword({ email })),
      onSignUp: ({ email }) => sample.ask(Intent.SignUp({ email })),
    });
  },
});

/** Each layout on screen, each answered by its own stand-in server. */
export function galleryBlockLogin<M>(h: ThemedH<M>) {
  return {
    'block-login': () =>
      blockStates(
        h,
        ...LOGIN_LAYOUTS.map((layout) =>
          Live(h, { key: `login-live-${layout}`, props: loginInitial(layout) }),
        ),
      ),
  };
}
