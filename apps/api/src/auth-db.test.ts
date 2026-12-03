import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { AuthBetterAuth, resolveAuthSecret } from '@repo/identity/runtime/better-auth.server';
import { Auth } from '@repo/identity/service/auth';
import { Effect, Option } from 'effect';

import { authDatabasePath, migrateLegacyAuthTables } from '@/auth-db';

test('authDatabasePath places BetterAuth beside file databases and keeps :memory:', () => {
  expect(authDatabasePath(':memory:')).toBe(':memory:');
  expect(authDatabasePath('.data/app.sqlite')).toBe(path.join('.data', 'app-auth.sqlite'));
  expect(authDatabasePath('/var/lib/clutch/prod.db')).toBe('/var/lib/clutch/prod-auth.db');
});

test('migrateLegacyAuthTables copies existing users and sessions into the sibling auth database', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'clutch-auth-migrate-'));
  try {
    const appDb = path.join(dir, 'app.sqlite');
    const authDb = authDatabasePath(appDb);
    const secret = resolveAuthSecret(appDb);
    const origin = 'http://127.0.0.1:4111';

    // Seed a user and active session inside a legacy single-file app.sqlite.
    const cookie = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const auth = yield* Auth;
          const res = yield* auth.handleRequest(
            new Request(`${origin}/api/auth/sign-up/email`, {
              method: 'POST',
              headers: { 'content-type': 'application/json', origin },
              body: JSON.stringify({
                name: 'Grace Hopper',
                email: 'grace@clutch.test',
                password: 'correct-horse-battery-staple',
              }),
            }),
          );
          expect(res.status).toBe(200);
          return res.headers
            .getSetCookie()
            .map((entry) => entry.split(';')[0] ?? '')
            .join('; ');
        }).pipe(Effect.provide(AuthBetterAuth({ databasePath: appDb, secret, baseURL: origin }))),
      ),
    );

    expect(migrateLegacyAuthTables(appDb, authDb)).toBe(true);
    // Second call is a no-op once the sibling database exists.
    expect(migrateLegacyAuthTables(appDb, authDb)).toBe(false);

    // Existing session cookie and password sign-in both work against the migrated auth database.
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const auth = yield* Auth;
          const actor = yield* auth.sessionFromHeaders({ cookie });
          expect(Option.isSome(actor)).toBe(true);
          const signIn = yield* auth.handleRequest(
            new Request(`${origin}/api/auth/sign-in/email`, {
              method: 'POST',
              headers: { 'content-type': 'application/json', origin },
              body: JSON.stringify({
                email: 'grace@clutch.test',
                password: 'correct-horse-battery-staple',
              }),
            }),
          );
          expect(signIn.status).toBe(200);
        }).pipe(Effect.provide(AuthBetterAuth({ databasePath: authDb, secret, baseURL: origin }))),
      ),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
