import {
  AuthCommandsLayer,
  AuthMessage,
  authScreenDefinition,
  authScreenLogic,
} from '@features/auth/model/auth';
import { appShortcuts } from '@repo/application/ui/shortcuts';
import { Button } from '@repo/design-system/ui/web/button';
import { List, ListItem } from '@repo/design-system/ui/web/list';
import { Screen } from '@repo/design-system/ui/web/screen';
import { Text } from '@repo/design-system/ui/web/text';
import { TextField } from '@repo/design-system/ui/web/text-field';
import { Component } from 'effect/ui';
import { Html, HtmlKeyboard } from 'effect/ui/html';

export const AuthScreen = Html.component(authScreenDefinition)
  .make({
    ...authScreenLogic,
    view: (h, model) => {
      const isSignUp = h.props.mode === 'sign-up';
      const title = isSignUp ? 'Create account' : 'Sign in';
      if (model.loadingSession) {
        return Screen(h).children(
          h.section
            .class('mx-auto flex w-full max-w-md flex-col gap-4')
            .children(
              h.h1.class('text-heading font-semibold text-fg').children(title),
              h.p.attr('role', 'status').class('text-label text-fg-muted').children('Loading…'),
            ),
        );
      }
      if (model.signedInEmail !== null) {
        return Screen(h).children(
          h.section
            .class('mx-auto flex w-full max-w-md flex-col gap-4')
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
              h.h1.class('text-heading font-semibold text-fg').children('Signed in'),
              List(h).children(
                ListItem(h).children(Text(h).class('break-all').children(model.signedInEmail)),
                ListItem(h).children(
                  Button(h, {
                    label: 'Sign out',
                    shortcut: appShortcuts['auth.signOut'].display,
                    disabled: model.busy,
                    onPress: AuthMessage.ClickedSignOut(),
                  }),
                ),
              ),
            ),
        );
      }
      const busyLabel = isSignUp ? 'Creating account…' : 'Signing in…';
      const submitLabel = model.busy ? busyLabel : title;
      return Screen(h).children(
        h.form
          .class('mx-auto flex w-full max-w-md flex-col gap-4')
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
            h.h1.class('text-heading font-semibold text-fg').children(title),
            model.error !== null &&
              h.p
                .attr('role', 'alert')
                .class('rounded-control border border-line bg-surface px-4 py-3 text-label text-fg')
                .children(model.error),
            List(h).children(
              isSignUp &&
                ListItem(h).children(
                  TextField(h, {
                    label: 'Name',
                    value: model.name,
                    onUpdate: (value) => AuthMessage.TypedName({ value }),
                  }).attr('autocomplete', 'name'),
                ),
              ListItem(h).children(
                TextField(h, {
                  label: 'Email',
                  kind: 'email',
                  value: model.email,
                  onUpdate: (value) => AuthMessage.TypedEmail({ value }),
                }).attr('autocomplete', 'email'),
              ),
              ListItem(h).children(
                TextField(h, {
                  label: 'Password',
                  kind: 'password',
                  value: model.password,
                  onUpdate: (value) => AuthMessage.TypedPassword({ value }),
                }).attr('autocomplete', isSignUp ? 'new-password' : 'current-password'),
              ),
              ListItem(h).children(
                Button(h, {
                  label: submitLabel,
                  primary: true,
                  shortcut: appShortcuts['auth.submit'].display,
                  disabled: model.busy,
                  onPress: AuthMessage.Submitted(),
                }),
              ),
            ),
          ),
      );
    },
  })
  .pipe(Component.provide(AuthCommandsLayer));
