import {
  AuthCommandsLayer,
  AuthMessage,
  authScreenDefinition,
  authScreenLogic,
} from '@features/auth/model/auth';
import {
  authCanvas,
  authDescription,
  authLoading,
  authSwitch,
  authTitle,
  brandMark,
} from '@features/auth/web/auth-frame';
import { appShortcuts } from '@repo/application/ui/shortcuts';
import { alert } from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import { card, cardContent, cardDescription, cardHeader } from '@repo/design-system/ui/web/card';
import { field } from '@repo/design-system/ui/web/field';
import { input } from '@repo/design-system/ui/web/input';
import { text } from '@repo/design-system/ui/web/text';
import { h1, muted } from '@repo/design-system/ui/web/typography';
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
              card(h, { className: 'w-full' }).children(
                cardHeader(h).children(
                  h1(h).children('Signed in'),
                  cardDescription(h).children('Your session syncs changes across devices.'),
                ),
                cardContent(h).children(
                  h.div.class('flex flex-col gap-4').children(
                    h.div
                      .class('rounded-control border border-line bg-press px-3 py-2.5')
                      .children(
                        muted(h).children('Account'),
                        h.div.class('break-all').children(text(h).children(model.signedInEmail)),
                      ),
                    button(h, {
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
              card(h).children(
                cardHeader(h).children(
                  h1(h).children(title),
                  cardDescription(h).children(authDescription(h.props.mode)),
                ),
                cardContent(h).children(
                  h.div.class('flex flex-col gap-4').children(
                    model.error !== null &&
                      alert(h, {
                        variant: 'destructive',
                        size: 'sm',
                        description: model.error,
                      }),
                    isSignUp &&
                      field(h, {
                        label: 'Name',
                        htmlFor: 'auth-name',
                        children: input(h, { disabled: model.busy })
                          .attr('type', 'text')
                          .attr('autocomplete', 'name')
                          .attr('placeholder', 'Ada Lovelace')
                          .value(model.name)
                          .on('input', ({ value }) => AuthMessage.TypedName({ value })),
                      }),
                    field(h, {
                      label: 'Email',
                      htmlFor: 'auth-email',
                      children: input(h, { disabled: model.busy })
                        .attr('type', 'email')
                        .attr('autocomplete', 'email')
                        .attr('placeholder', 'name@company.com')
                        .value(model.email)
                        .on('input', ({ value }) => AuthMessage.TypedEmail({ value })),
                    }),
                    field(h, {
                      label: 'Password',
                      htmlFor: 'auth-password',
                      ...(isSignUp ? { description: 'Use at least 8 characters.' } : {}),
                      children: input(h, { disabled: model.busy })
                        .attr('type', 'password')
                        .attr('autocomplete', isSignUp ? 'new-password' : 'current-password')
                        .attr('placeholder', isSignUp ? 'At least 8 characters' : 'Your password')
                        .value(model.password)
                        .on('input', ({ value }) => AuthMessage.TypedPassword({ value })),
                    }),
                    button(h, {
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
          authSwitch(h, h.props.mode),
        ),
      );
    },
  })
  .pipe(Component.provide(AuthCommandsLayer));
