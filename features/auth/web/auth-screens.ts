import {
  AuthCommandsLayer,
  AuthMessage,
  authScreenDefinition,
  authScreenLogic,
} from '@features/auth/model/auth';
import { authCanvas, authLoading, authTitle, brandMark } from '@features/auth/web/auth-frame';
import { AppRoute } from '@repo/application/ui/routes';
import { appShortcuts } from '@repo/application/ui/shortcuts';
import { Alert } from '@repo/design-system/ui/web/alert';
import { Button } from '@repo/design-system/ui/web/button';
import { Card, CardContent, CardDescription, CardHeader } from '@repo/design-system/ui/web/card';
import { Field } from '@repo/design-system/ui/web/field';
import { Input } from '@repo/design-system/ui/web/input';
import { Text } from '@repo/design-system/ui/web/text';
import { H1, Muted } from '@repo/design-system/ui/web/typography';
import { Component } from 'effect/ui';
import { Html, HtmlKeyboard } from 'effect/ui/html';

export const AuthScreen = Html.component(authScreenDefinition)
  .make({
    ...authScreenLogic,
    view: (h, model) => {
      const isSignUp = h.props.mode === 'sign-up';
      const title = authTitle(h.props.mode);
      if (model.loadingSession) {
        return authLoading(h, h.props.mode);
      }
      if (model.signedInEmail !== null) {
        return authCanvas(h).children(
          h.section
            .class('flex w-full max-w-md flex-col items-center gap-6')
            .on(
              'keydown',
              HtmlKeyboard.shortcuts([
                {
                  key: appShortcuts['auth.signOut'].key,
                  mod: appShortcuts['auth.signOut'].mod,
                  shift: appShortcuts['auth.signOut'].shift,
                  whileTyping: appShortcuts['auth.signOut'].whileTyping,
                  message: AuthMessage.ClickedSignOut(),
                },
              ]),
              { preventDefault: true },
            )
            .children(
              brandMark(h),
              Card(h, { className: 'w-full' }).children(
                CardHeader(h).children(
                  H1(h).children('Signed in'),
                  CardDescription(h).children('Your session syncs changes across devices.'),
                ),
                CardContent(h).children(
                  h.div.class('flex flex-col gap-4').children(
                    h.div
                      .class('rounded-control border border-line bg-press px-3 py-2.5')
                      .children(
                        Muted(h).children('Account'),
                        h.div.class('break-all').children(Text(h).children(model.signedInEmail)),
                      ),
                    Button(h, {
                      label: 'Sign out',
                      variant: 'secondary',
                      className: 'w-full',
                      shortcut: appShortcuts['auth.signOut'].display,
                      disabled: model.busy,
                      onPress: AuthMessage.ClickedSignOut(),
                    }),
                  ),
                ),
              ),
              h.a
                .attr('href', '/')
                .class('text-caption text-accent-text hover:underline focus-visible:shadow-focus')
                .children('Return to workspace'),
            ),
        );
      }
      const busyLabel = isSignUp ? 'Creating account…' : 'Signing in…';
      const submitLabel = model.busy ? busyLabel : title;
      return authCanvas(h).children(
        h.div.class('flex w-full max-w-md flex-col items-center gap-6').children(
          brandMark(h),
          h.form
            .class('w-full')
            .on('submit', AuthMessage.Submitted(), { preventDefault: true })
            .on(
              'keydown',
              HtmlKeyboard.shortcuts([
                {
                  key: appShortcuts['auth.submit'].key,
                  mod: appShortcuts['auth.submit'].mod,
                  whileTyping: appShortcuts['auth.submit'].whileTyping,
                  message: AuthMessage.Submitted(),
                },
              ]),
              { preventDefault: true },
            )
            .children(
              Card(h).children(
                CardHeader(h).children(
                  H1(h).children(title),
                  CardDescription(h).children(
                    isSignUp
                      ? 'Create an account to sync your workspace across devices.'
                      : 'Sign in with your email and password to continue.',
                  ),
                ),
                CardContent(h).children(
                  h.div.class('flex flex-col gap-4').children(
                    model.error !== null &&
                      Alert(h, {
                        variant: 'destructive',
                        size: 'sm',
                        description: model.error,
                      }),
                    isSignUp &&
                      Field(h, {
                        label: 'Name',
                        htmlFor: 'auth-name',
                        children: Input(h, { disabled: model.busy })
                          .attr('type', 'text')
                          .attr('autocomplete', 'name')
                          .attr('placeholder', 'Ada Lovelace')
                          .value(model.name)
                          .on('input', ({ value }) => AuthMessage.TypedName({ value })),
                      }),
                    Field(h, {
                      label: 'Email',
                      htmlFor: 'auth-email',
                      children: Input(h, { disabled: model.busy })
                        .attr('type', 'email')
                        .attr('autocomplete', 'email')
                        .attr('placeholder', 'name@company.com')
                        .value(model.email)
                        .on('input', ({ value }) => AuthMessage.TypedEmail({ value })),
                    }),
                    Field(h, {
                      label: 'Password',
                      htmlFor: 'auth-password',
                      ...(isSignUp ? { description: 'Use at least 8 characters.' } : {}),
                      children: Input(h, { disabled: model.busy })
                        .attr('type', 'password')
                        .attr('autocomplete', isSignUp ? 'new-password' : 'current-password')
                        .attr('placeholder', isSignUp ? 'At least 8 characters' : 'Your password')
                        .value(model.password)
                        .on('input', ({ value }) => AuthMessage.TypedPassword({ value })),
                    }),
                    Button(h, {
                      label: submitLabel,
                      variant: 'primary',
                      className: 'w-full',
                      shortcut: appShortcuts['auth.submit'].display,
                      disabled: model.busy,
                      loading: model.busy,
                      onPress: AuthMessage.Submitted(),
                    }),
                  ),
                ),
              ),
            ),
          h.div.class('flex items-center gap-1 text-caption text-fg-muted').children(
            isSignUp ? 'Already have an account?' : 'Need an account?',
            Button(h, {
              label: isSignUp ? 'Sign in' : 'Sign up',
              variant: 'link',
              size: 'sm',
              element: h.a.attr('href', isSignUp ? AppRoute.SignIn.href() : AppRoute.SignUp.href()),
            }),
          ),
        ),
      );
    },
  })
  .pipe(Component.provide(AuthCommandsLayer));
