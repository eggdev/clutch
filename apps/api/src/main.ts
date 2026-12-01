import { mkdirSync } from 'node:fs';

import { BunHttpServer, BunRuntime } from '@effect/platform-bun';
import { ActorsDev } from '@repo/identity/runtime/dev.server';
import { Actors } from '@repo/identity/service/actors';
import { WebhookSignatureLive } from '@repo/notes/service/webhook-signature';
import { DatabasePglite, DatabasePostgres } from '@repo/sync/runtime/database.server';
import { SessionEnded, sessionEndedCode } from '@repo/sync/types/session-ended';
import { Config, Data, Effect, Layer, Option } from 'effect';

import { api } from '@/server';
import type { TestPackage } from '@/server';

/** A production API that lacks a fact it needs. The message names the fact and where it comes from. */
class ProductionSetupMissing extends Data.TaggedError('ProductionSetupMissing')<{
  readonly message: string;
}> {}

/**
 * The actors of production: the project's sign-in vendor behind `Actors`. A
 * project replaces this refusal with its vendor's Layer. Production never
 * runs `ActorsDev`, because any client can claim any actor with it.
 */
const ActorsLive: Layer.Layer<Actors, ProductionSetupMissing> = Layer.effect(Actors)(
  Effect.fail(
    new ProductionSetupMissing({
      message:
        'The API runs as production unless APP_ENV=development, and production needs the Live Actors Layer ' +
        'of the sign-in vendor. The template has none. Write it in packages/identity/runtime/ and provide it ' +
        'as ActorsLive in apps/api/src/main.ts. A product with no sign-in sets APP_ACCESS=public instead. ' +
        'See docs/contributing/architecture/request-context.md.',
    }),
  ),
);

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
 * The composition root of the API. It runs as production unless
 * `APP_ENV=development`, so a deploy that forgets the variable, or misspells
 * its name, still fails closed. Production needs `DATABASE_URL` and runs
 * `ActorsLive`. Development runs Postgres when `DATABASE_URL` is set,
 * otherwise PGlite in `.data/pglite`, so it needs no database server, and runs
 * `ActorsDev`. The API's `dev` target sets `APP_ENV=development`.
 * `APP_ACCESS=public` runs `ActorsPublic` in either environment, for a product
 * with no sign-in. Only that exact value selects it, so a missing or
 * misspelled variable still needs the Live Layer in production.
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
      const url = yield* Config.option(Config.String('DATABASE_URL'));
      if (production && Option.isNone(url)) {
        return yield* Effect.fail(
          new ProductionSetupMissing({
            message:
              'The API runs as production unless APP_ENV=development, and production needs DATABASE_URL, ' +
              'the Postgres connection string from the database host. Production never falls back to PGlite.',
          }),
        );
      }
      const signIn: Layer.Layer<Actors, Config.ConfigError | ProductionSetupMissing> = production
        ? ActorsLive
        : ActorsDev;
      const actors = access === 'public' ? ActorsPublic : signIn;
      if (Option.isSome(url)) {
        return api(DatabasePostgres(url.value), more).pipe(Layer.provide(actors));
      }
      const dataDir = yield* Config.String('PGLITE_DIR').pipe(Config.withDefault('.data/pglite'));
      // PGlite creates its folder but not the folders above it.
      mkdirSync(dataDir, { recursive: true });
      return api(DatabasePglite(dataDir), more).pipe(Layer.provide(actors));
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
