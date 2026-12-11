import * as Native from '@effect/ui-native/Native';
import {
  AuthCommandsLayer,
  AuthMessage,
  authScreenDefinition,
  authScreenLogic,
} from '@features/auth/model/auth';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { heading } from '@repo/design-system/ui/native/heading';
import { list, listItem } from '@repo/design-system/ui/native/list';
import { screen } from '@repo/design-system/ui/native/screen';
import { text } from '@repo/design-system/ui/native/text';
import { textField } from '@repo/design-system/ui/native/text-field';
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
        return screen(h).children(
          h.view
            .style({ gap: nativeMetrics.spacing * 4, padding: nativeMetrics.spacing * 4 })
            .children(
              heading(h, 1).children('Signed in'),
              list(h).children(
                listItem(h).children(text(h).children(model.signedInEmail)),
                listItem(h).children(
                  button(h, {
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
      return screen(h).children(
        h.view
          .style({ gap: nativeMetrics.spacing * 4, padding: nativeMetrics.spacing * 4 })
          .children(
            heading(h, 1).children(title),
            model.error !== null && text(h).prop('role', 'alert').children(model.error),
            list(h).children(
              isSignUp &&
                listItem(h).children(
                  textField(h, {
                    label: 'Name',
                    value: model.name,
                    onUpdate: (value) => AuthMessage.TypedName({ value }),
                  }),
                ),
              listItem(h).children(
                textField(h, {
                  label: 'Email',
                  kind: 'email',
                  value: model.email,
                  onUpdate: (value) => AuthMessage.TypedEmail({ value }),
                }),
              ),
              listItem(h).children(
                textField(h, {
                  label: 'Password',
                  kind: 'password',
                  value: model.password,
                  onUpdate: (value) => AuthMessage.TypedPassword({ value }),
                }),
              ),
              listItem(h).children(
                button(h, {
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
