import { mkdirSync } from 'node:fs';

import { BunHttpServer, BunRuntime } from '@effect/platform-bun';
import { ActorsDev } from '@repo/identity/runtime/dev.server';
import { Actors } from '@repo/identity/service/actors';
import { WebhookSignatureLive } from '@repo/notes/service/webhook-signature';
import { DatabasePglite, DatabasePostgres } from '@repo/sync/runtime/database.server';
import { Config, Data, Effect, Layer, Option } from 'effect';

import { api } from '@/server';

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
        'as ActorsLive in apps/api/src/main.ts. See docs/contributing/architecture/request-context.md.',
    }),
  ),
);

/**
 * The composition root of the API. It runs as production unless
 * `APP_ENV=development`, so a deploy that forgets the variable, or misspells
 * its name, still fails closed. Production needs `DATABASE_URL` and runs
 * `ActorsLive`. Development runs Postgres when `DATABASE_URL` is set,
 * otherwise PGlite in `.data/pglite`, so it needs no database server, and runs
 * `ActorsDev`. The API's `dev` target sets `APP_ENV=development`.
 */
const app = Layer.unwrap(
  Effect.gen(function* () {
    const environment = yield* Config.Literals(['development', 'production'], 'APP_ENV').pipe(
      Config.withDefault('production'),
    );
    const production = environment === 'production';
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
    const actors: Layer.Layer<Actors, Config.ConfigError | ProductionSetupMissing> = production
      ? ActorsLive
      : ActorsDev;
    if (Option.isSome(url)) {
      return api(DatabasePostgres(url.value)).pipe(Layer.provide(actors));
    }
    const dataDir = yield* Config.String('PGLITE_DIR').pipe(Config.withDefault('.data/pglite'));
    // PGlite creates its folder but not the folders above it.
    mkdirSync(dataDir, { recursive: true });
    return api(DatabasePglite(dataDir)).pipe(Layer.provide(actors));
  }),
);

const http = Layer.unwrap(
  Effect.map(Config.Port('PORT').pipe(Config.withDefault(4000)), (port) =>
    BunHttpServer.layer({ port }),
  ),
);

BunRuntime.runMain(
  Layer.launch(app.pipe(Layer.provide(WebhookSignatureLive), Layer.provide(http))),
);
