import * as Native from '@effect/ui-native/Native';
import {
  AuthCommandsLayer,
  AuthMessage,
  authScreenDefinition,
  authScreenLogic,
} from '@features/auth/model/auth';
import {
  Button,
  Heading,
  List,
  ListItem,
  nativeThemeReads,
  Screen,
  Text,
  TextField,
} from '@repo/design-system/ui/native';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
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
                    disabled: model.busy,
                    onPress: AuthMessage.ClickedSignOut(),
                  }),
                ),
              ),
            ),
        );
      }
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
                  label: title,
                  primary: true,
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
