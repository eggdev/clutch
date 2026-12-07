import * as Native from '@effect/ui-native/Native';
import {
  AuthCommandsLayer,
  AuthMessage,
  authScreenDefinition,
  authScreenLogic,
} from '@features/auth/model/auth';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Heading } from '@repo/design-system/ui/native/heading';
import { List, ListItem } from '@repo/design-system/ui/native/list';
import { Screen } from '@repo/design-system/ui/native/screen';
import { Text } from '@repo/design-system/ui/native/text';
import { TextField } from '@repo/design-system/ui/native/text-field';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Component } from 'effect/ui';

export const AuthScreen = Native.component({
  ...authScreenDefinition,
  reads: nativeThemeReads,
})
  .make({
    ...authScreenLogic,
    view: (h, model) => {
      const isSignUp = h.props.mode === 'sign-up';
      const title = isSignUp ? 'Create account' : 'Sign in';
      if (model.signedInEmail !== null) {
        return Screen(h).children(
          h.view
            .style({ gap: nativeMetrics.spacing * 4, padding: nativeMetrics.spacing * 4 })
            .children(
              Heading(h, 1).children('Signed in'),
              List(h).children(
                ListItem(h).children(Text(h).children(model.signedInEmail)),
                ListItem(h).children(
                  Button(h, {
                    label: 'Sign out',
                    variant: 'secondary',
                    disabled: model.busy,
                    onPress: AuthMessage.ClickedSignOut(),
                  }),
                ),
              ),
            ),
        );
      }
      const busyLabel = isSignUp ? 'Creating account…' : 'Signing in…';
      return Screen(h).children(
        h.view
          .style({ gap: nativeMetrics.spacing * 4, padding: nativeMetrics.spacing * 4 })
          .children(
            Heading(h, 1).children(title),
            model.error !== null && Text(h).prop('role', 'alert').children(model.error),
            List(h).children(
              isSignUp &&
                ListItem(h).children(
                  TextField(h, {
                    label: 'Name',
                    value: model.name,
                    onUpdate: (value) => AuthMessage.TypedName({ value }),
                  }),
                ),
              ListItem(h).children(
                TextField(h, {
                  label: 'Email',
                  kind: 'email',
                  value: model.email,
                  onUpdate: (value) => AuthMessage.TypedEmail({ value }),
                }),
              ),
              ListItem(h).children(
                TextField(h, {
                  label: 'Password',
                  kind: 'password',
                  value: model.password,
                  onUpdate: (value) => AuthMessage.TypedPassword({ value }),
                }),
              ),
              ListItem(h).children(
                Button(h, {
                  label: model.busy ? busyLabel : title,
                  variant: 'primary',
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
