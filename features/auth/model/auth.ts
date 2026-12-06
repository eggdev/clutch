import { OpenAuth } from '@features/auth/gate';
import type { Update } from '@repo/application/ui/update';
import { AuthClient } from '@repo/identity/ui/auth';
import { Effect, Layer, Option, Schema } from 'effect';
import { Command, Component, UiSchema } from 'effect/ui';

export const AuthMode = Schema.Literals(['sign-in', 'sign-up']);
export type AuthMode = typeof AuthMode.Type;

export const AuthMessage = UiSchema.TaggedEnum({
  TypedName: { value: Schema.String },
  TypedEmail: { value: Schema.String },
  TypedPassword: { value: Schema.String },
  Submitted: {},
  ClickedSignOut: {},
  ClickedSwitch: {},
  LoadedSession: { email: Schema.NullOr(Schema.String) },
  AuthSucceeded: { email: Schema.String },
  AuthFailed: { message: Schema.String },
  SignedOut: {},
});

const AuthAction = Schema.Union([
  Schema.Struct({ kind: Schema.Literal('load-session') }),
  Schema.Struct({
    kind: Schema.Literal('sign-up'),
    name: Schema.String,
    email: Schema.String,
    password: Schema.String,
  }),
  Schema.Struct({
    kind: Schema.Literal('sign-in'),
    email: Schema.String,
    password: Schema.String,
  }),
  Schema.Struct({ kind: Schema.Literal('sign-out') }),
]);

class RunAuthAction extends Command.Service<RunAuthAction>()('auth/RunAuthAction', {
  args: { action: AuthAction },
  success: AuthMessage,
  mode: 'queue',
}) {
  static readonly layer = this.toLayer(
    AuthClient.pipe(
      Effect.map((client) => ({ action }) => {
        switch (action.kind) {
          case 'load-session': {
            return client.getSession().pipe(
              Effect.map((session) =>
                AuthMessage.LoadedSession({
                  email: Option.isSome(session) ? session.value.email : null,
                }),
              ),
            );
          }
          case 'sign-up': {
            return client
              .signUp({ name: action.name, email: action.email, password: action.password })
              .pipe(
                Effect.map((result) =>
                  result.ok
                    ? AuthMessage.AuthSucceeded({ email: result.user.email })
                    : AuthMessage.AuthFailed({ message: result.message }),
                ),
              );
          }
          case 'sign-in': {
            return client
              .signIn({ email: action.email, password: action.password })
              .pipe(
                Effect.map((result) =>
                  result.ok
                    ? AuthMessage.AuthSucceeded({ email: result.user.email })
                    : AuthMessage.AuthFailed({ message: result.message }),
                ),
              );
          }
          case 'sign-out': {
            return client.signOut().pipe(Effect.as(AuthMessage.SignedOut()));
          }
        }
      }),
    ),
  );
}

export const AuthCommandsLayer = Layer.mergeAll(RunAuthAction.layer, OpenAuth.layer);

export const authScreenDefinition = {
  name: 'AuthScreen',
  props: Schema.Struct({ mode: AuthMode }),
  model: Schema.Struct({
    name: Schema.String,
    email: Schema.String,
    password: Schema.String,
    loadingSession: Schema.Boolean,
    busy: Schema.Boolean,
    error: Schema.NullOr(Schema.String),
    signedInEmail: Schema.NullOr(Schema.String),
  }),
  message: AuthMessage,
};

const AuthDef = Component.define(authScreenDefinition);

export const authScreenLogic = {
  init: AuthDef.init(($) =>
    $.set({
      name: '',
      email: '',
      password: '',
      loadingSession: true,
      busy: false,
      error: null,
      signedInEmail: null,
    }).run(RunAuthAction.make({ action: { kind: 'load-session' } })),
  ),
  update: {
    TypedName: ($: Update<typeof AuthDef>, { value }: typeof AuthMessage.cases.TypedName.Type) =>
      $.evolve({ name: value, error: null }),
    TypedEmail: ($: Update<typeof AuthDef>, { value }: typeof AuthMessage.cases.TypedEmail.Type) =>
      $.evolve({ email: value, error: null }),
    TypedPassword: (
      $: Update<typeof AuthDef>,
      { value }: typeof AuthMessage.cases.TypedPassword.Type,
    ) => $.evolve({ password: value, error: null }),
    Submitted: ($: Update<typeof AuthDef>) => {
      if ($.model.busy) {
        return $.model;
      }
      const email = $.model.email.trim();
      const { password } = $.model;
      if ($.props.mode === 'sign-up') {
        const name = $.model.name.trim();
        if (!name) {
          return $.evolve({ error: 'Name is required.' });
        }
        if (!email) {
          return $.evolve({ error: 'Email is required.' });
        }
        if (password.length < 8) {
          return $.evolve({ error: 'Password must be at least 8 characters.' });
        }
        return $.evolve({ busy: true, error: null }).run(
          RunAuthAction.make({ action: { kind: 'sign-up', name, email, password } }),
        );
      }
      if (!email || !password) {
        return $.evolve({ error: 'Email and password are required.' });
      }
      return $.evolve({ busy: true, error: null }).run(
        RunAuthAction.make({ action: { kind: 'sign-in', email, password } }),
      );
    },
    ClickedSignOut: ($: Update<typeof AuthDef>) =>
      $.evolve({ busy: true, error: null }).run(
        RunAuthAction.make({ action: { kind: 'sign-out' } }),
      ),
    ClickedSwitch: ($: Update<typeof AuthDef>) =>
      $.run(OpenAuth.make({ mode: $.props.mode === 'sign-up' ? 'sign-in' : 'sign-up' })),
    LoadedSession: (
      $: Update<typeof AuthDef>,
      { email }: typeof AuthMessage.cases.LoadedSession.Type,
    ) => $.evolve({ loadingSession: false, signedInEmail: email }),
    AuthSucceeded: (
      $: Update<typeof AuthDef>,
      { email }: typeof AuthMessage.cases.AuthSucceeded.Type,
    ) => $.evolve({ busy: false, error: null, password: '', signedInEmail: email }),
    AuthFailed: (
      $: Update<typeof AuthDef>,
      { message }: typeof AuthMessage.cases.AuthFailed.Type,
    ) => $.evolve({ busy: false, error: message }),
    SignedOut: ($: Update<typeof AuthDef>) =>
      $.evolve({ busy: false, error: null, password: '', signedInEmail: null }),
  },
};
