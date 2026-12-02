import type { AuthMode } from '@features/auth/model/auth';
import { Component } from 'effect/ui';
import type { Html } from 'effect/ui/html';

const AuthScreen = Component.lazy('AuthScreen', async () => {
  const feature = await import('@features/auth/web/auth-screens');
  return feature.AuthScreen;
});

function authPage<M>(h: Html.H<M>, mode: AuthMode) {
  return AuthScreen(h, {
    key: mode,
    props: { mode },
    fallback: (result) =>
      h.p
        .attr('role', 'status')
        .children(
          result._tag === 'Failure'
            ? 'Could not load authentication screen. Reload the app to try again.'
            : 'Loading…',
        ),
  });
}

/** The sign-in screen. Its code loads on the first visit. */
export const signInPage = <M>(h: Html.H<M>) => authPage(h, 'sign-in');

/** The sign-up screen. Its code loads on the first visit. */
export const signUpPage = <M>(h: Html.H<M>) => authPage(h, 'sign-up');
