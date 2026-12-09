import { expect, test } from 'bun:test';

import {
  AuthCommandsLayer,
  AuthMessage,
  authScreenDefinition,
  authScreenLogic,
} from '@features/auth/model/auth';
import { AppRoute } from '@repo/application/ui/routes';
import type { AuthUser } from '@repo/identity/types/auth';
import { AuthClient } from '@repo/identity/ui/auth';
import { Effect, Layer, Option } from 'effect';
import { Component, Router } from 'effect/ui';
import { TestHost } from 'effect/ui/testing';

const AuthComponent = Component.define(authScreenDefinition)
  .make({
    ...authScreenLogic,
    view: (h, model) => h.el('div').children(model.signedInEmail ?? model.error ?? h.props.mode),
  })
  .pipe(Component.provide(AuthCommandsLayer));

function makeFakeAuthClient() {
  let current: AuthUser | null = null;
  const users = new Map<string, { password: string; user: AuthUser }>();
  return Layer.succeed(AuthClient)({
    getSession: () => Effect.sync(() => (current ? Option.some(current) : Option.none())),
    signUp: ({ name, email, password }) =>
      Effect.sync(() => {
        if (users.has(email)) {
          return { ok: false, message: 'User already exists.' };
        }
        const user: AuthUser = { id: `u-${email}`, name, email, organizationId: `org-${email}` };
        users.set(email, { password, user });
        current = user;
        return { ok: true, user };
      }),
    signIn: ({ email, password }) =>
      Effect.sync(() => {
        const entry = users.get(email);
        if (!entry || entry.password !== password) {
          return { ok: false, message: 'Invalid email or password.' };
        }
        current = entry.user;
        return { ok: true, user: entry.user };
      }),
    signOut: () =>
      Effect.sync(() => {
        current = null;
      }),
  });
}

test('sign-up validates short passwords, registers a user, signs out, and sign-in rejects wrong passwords', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const signUp = yield* TestHost.mount(AuthComponent, { mode: 'sign-up' });
        yield* TestHost.settle;

        signUp.send(AuthMessage.TypedName({ value: 'Ada' }));
        signUp.send(AuthMessage.TypedEmail({ value: 'ada@example.test' }));
        signUp.send(AuthMessage.TypedPassword({ value: 'short' }));
        signUp.send(AuthMessage.Submitted());
        yield* TestHost.settle;
        expect(signUp.model()?.error).toBe('Use at least 8 characters for your password.');

        signUp.send(AuthMessage.TypedPassword({ value: 'long-enough-password' }));
        signUp.send(AuthMessage.Submitted());
        yield* TestHost.settle;
        expect(signUp.model()?.signedInEmail).toBe('ada@example.test');

        signUp.send(AuthMessage.ClickedSignOut());
        yield* TestHost.settle;
        expect(signUp.model()?.signedInEmail).toBeNull();

        const signIn = yield* TestHost.mount(AuthComponent, { mode: 'sign-in' });
        yield* TestHost.settle;
        signIn.send(AuthMessage.TypedEmail({ value: 'ada@example.test' }));
        signIn.send(AuthMessage.TypedPassword({ value: 'wrong-password' }));
        signIn.send(AuthMessage.Submitted());
        yield* TestHost.settle;
        expect(signIn.model()?.error).toBe('Invalid email or password.');

        signIn.send(AuthMessage.TypedPassword({ value: 'long-enough-password' }));
        signIn.send(AuthMessage.Submitted());
        yield* TestHost.settle;
        expect(signIn.model()?.signedInEmail).toBe('ada@example.test');
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          makeFakeAuthClient(),
          Router.memory({ routes: AppRoute, url: '/sign-up' }),
        ),
      ),
    ),
  );
});
