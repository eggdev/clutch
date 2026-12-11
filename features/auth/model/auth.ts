import type { Update } from '@repo/application/ui/update';
import * as Auth from '@repo/identity/ui/auth';
import { Effect, Match, Option, Schema } from 'effect';
import { Command, Component, UiSchema } from 'effect/ui';

export const AuthMode = Schema.Literals(['sign-in', 'sign-up']);
export type AuthMode = typeof AuthMode.Type;

export const AuthMessage = UiSchema.TaggedEnum({
  TypedName: { value: Schema.String },
  TypedEmail: { value: Schema.String },
  TypedPassword: { value: Schema.String },
  Submitted: {},
  ClickedSignOut: {},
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
    Auth.AuthClient.pipe(
      Effect.map(
        (client) =>
          ({ action }) =>
            Match.value(action).pipe(
              Match.discriminatorsExhaustive('kind')({
                'load-session': () =>
                  client.getSession().pipe(
                    Effect.map((session) =>
                      AuthMessage.LoadedSession({
                        email: Option.isSome(session) ? session.value.email : null,
                      }),
                    ),
                  ),
                'sign-up': ({ name, email, password }) =>
                  client
                    .signUp({ name, email, password })
                    .pipe(
                      Effect.map((result) =>
                        result.ok
                          ? AuthMessage.AuthSucceeded({ email: result.user.email })
                          : AuthMessage.AuthFailed({ message: result.message }),
                      ),
                    ),
                'sign-in': ({ email, password }) =>
                  client
                    .signIn({ email, password })
                    .pipe(
                      Effect.map((result) =>
                        result.ok
                          ? AuthMessage.AuthSucceeded({ email: result.user.email })
                          : AuthMessage.AuthFailed({ message: result.message }),
                      ),
                    ),
                'sign-out': () => client.signOut().pipe(Effect.as(AuthMessage.SignedOut())),
              }),
            ),
      ),
    ),
  );
}

export const AuthCommandsLayer = RunAuthAction.layer;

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
          return $.evolve({ error: 'Enter your name.' });
        }
        if (!email) {
          return $.evolve({ error: 'Enter your email.' });
        }
        if (password.length < 8) {
          return $.evolve({ error: 'Use at least 8 characters for your password.' });
        }
        return $.evolve({ busy: true, error: null }).run(
          RunAuthAction.make({ action: { kind: 'sign-up', name, email, password } }),
        );
      }
      if (!email || !password) {
        return $.evolve({ error: 'Enter your email and password.' });
      }
      return $.evolve({ busy: true, error: null }).run(
        RunAuthAction.make({ action: { kind: 'sign-in', email, password } }),
      );
    },
    ClickedSignOut: ($: Update<typeof AuthDef>) =>
      $.evolve({ busy: true, error: null }).run(
        RunAuthAction.make({ action: { kind: 'sign-out' } }),
      ),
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
