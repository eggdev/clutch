import { mkdirSync } from 'node:fs';
import path from 'node:path';

import { BunHttpServer, BunRuntime } from '@effect/platform-bun';
import {
  ActorsBetterAuth,
  ActorsDevWithAuth,
  AuthBetterAuth,
  resolveAuthSecret,
} from '@repo/identity/runtime/better-auth.server';
import { Actors } from '@repo/identity/service/actors';
import { WebhookSignatureLive } from '@repo/notes/service/webhook-signature';
import { DatabaseSqlite } from '@repo/sync/runtime/database.server';
import { SessionEnded, sessionEndedCode } from '@repo/sync/types/session-ended';
import { Config, Effect, Layer, Option } from 'effect';

import { api } from '@/server';
import type { TestPackage } from '@/server';

/**
 * The actors of production: BetterAuth sessions over the app's SQLite database.
 * Production never trusts development actor headers or cookies; any request
 * without a valid session ends with `SessionEnded`.
 */
const ActorsLive = ActorsBetterAuth(() => Effect.die(new SessionEnded({ code: sessionEndedCode })));

/**
 * The actors of public mode, which `APP_ACCESS=public` selects: every
 * request is an anonymous visitor, who has no session, no user and no
 * organization. Every sync command and load is tenant-scoped, so a visitor
 * reaches none: the sync socket closes with code 4401 at its upgrade, and an
 * MCP tool call gets HTTP 401. A visitor reaches only HTTP routes that ask
 * `Actors` for nothing. See docs/contributing/architecture/request-context.md#public-mode.
 */
const ActorsPublic: Layer.Layer<Actors> = Layer.succeed(Actors)({
  access: 'public',
  fromHeaders: () => Effect.die(new SessionEnded({ code: sessionEndedCode })),
});

/**
 * BetterAuth keeps its own SQLite file beside the app database so concurrent
 * BetterAuth transactions and sync writes never collide on WAL snapshots
 * (`SQLITE_BUSY_SNAPSHOT`).
 */
function authDatabasePath(databasePath: string): string {
  if (databasePath === ':memory:') {
    return ':memory:';
  }
  const parsed = path.parse(databasePath);
  return path.join(parsed.dir, `${parsed.name}-auth${parsed.ext || '.sqlite'}`);
}

/**
 * The composition root of the API. Both development and production run on
 * SQLite (`DATABASE_PATH`, defaulting to `.data/app.sqlite`) with BetterAuth
 * mounted at `/api/auth/*`. Production (`APP_ENV=production`, the default)
 * runs `ActorsLive` and never honors development headers. Development
 * (`APP_ENV=development`, set by the API's `dev` target) runs
 * `ActorsDevWithAuth`, which honors real BetterAuth cookies first and falls
 * back to development headers or cookies when none is present.
 * `APP_ACCESS=public` runs `ActorsPublic` in either environment for a product
 * with no sign-in.
 */
const app = (more: ReadonlyArray<TestPackage>) =>
  Layer.unwrap(
    Effect.gen(function* () {
      const environment = yield* Config.Literals(['development', 'production'], 'APP_ENV').pipe(
        Config.withDefault('production'),
      );
      const production = environment === 'production';
      const access = yield* Config.Literals(['sign-in', 'public'], 'APP_ACCESS').pipe(
        Config.withDefault('sign-in'),
      );
      const databasePath = yield* Config.String('DATABASE_PATH').pipe(
        Config.withDefault('.data/app.sqlite'),
      );
      if (databasePath !== ':memory:') {
        mkdirSync(path.dirname(databasePath), { recursive: true });
      }
      if (access === 'public') {
        return api(DatabaseSqlite(databasePath), more).pipe(Layer.provide(ActorsPublic));
      }
      const explicitSecret = yield* Config.option(Config.String('BETTER_AUTH_SECRET'));
      const explicitBaseURL = yield* Config.option(Config.String('BETTER_AUTH_URL'));
      const portlessURL = yield* Config.option(Config.String('PORTLESS_URL'));
      const port = yield* Config.Port('PORT').pipe(Config.withDefault(4000));
      const baseURL = Option.getOrElse(
        Option.orElse(explicitBaseURL, () => portlessURL),
        () => `http://127.0.0.1:${port}`,
      );
      const syncOrigins = yield* Config.option(Config.String('SYNC_ORIGINS'));
      const trustedOrigins = Option.match(syncOrigins, {
        onNone: () => [],
        onSome: (value) =>
          value
            .split(',')
            .map((entry) => entry.trim())
            .filter((entry) => entry.length > 0),
      });
      const authLayer = AuthBetterAuth({
        databasePath: authDatabasePath(databasePath),
        secret: resolveAuthSecret(databasePath, Option.getOrUndefined(explicitSecret)),
        baseURL,
        allowLocalhostOrigins: !production,
        ...(trustedOrigins.length > 0 ? { trustedOrigins } : {}),
      });
      const actors = (production ? ActorsLive : ActorsDevWithAuth).pipe(
        Layer.provideMerge(authLayer),
      );
      return api(DatabaseSqlite(databasePath), more).pipe(Layer.provide(actors));
    }),
  );

const http = Layer.unwrap(
  Effect.map(Config.Port('PORT').pipe(Config.withDefault(4000)), (port) =>
    BunHttpServer.layer({ port }),
  ),
);

/**
 * Runs the API until the process stops. A test entry adds its own packages in
 * `more`, so a spawned API can offer a tool that the product packages do not.
 */
export function launch(more: ReadonlyArray<TestPackage> = []) {
  BunRuntime.runMain(
    Layer.launch(app(more).pipe(Layer.provide(WebhookSignatureLive), Layer.provide(http))),
  );
}

if (import.meta.main) {
  launch();
}
