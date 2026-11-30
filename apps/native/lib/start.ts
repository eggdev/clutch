import { ClientApplication } from '@repo/application/ui/client';
import { ClientConfigurationError } from '@repo/application/ui/client-error';
import { openLocalDatabase } from '@repo/sync/runtime/local-database.native';
import { deviceStamps } from '@repo/sync/runtime/pool-doors';
import { ClientDatabase } from '@repo/sync/ui/client-database';
import { Effect, Layer } from 'effect';
import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';

import { packages } from '@/lib/packages';
import { syncUrl } from '@/lib/server';

const connectionReady = Effect.callback<null>((resume) => {
  let task: ReturnType<typeof setTimeout> | undefined;
  const frame = requestAnimationFrame(() => {
    task = setTimeout(() => resume(Effect.succeed(null)), 0);
  });
  return Effect.sync(() => {
    cancelAnimationFrame(frame);
    clearTimeout(task);
  });
}).pipe(Effect.asVoid, Effect.raceFirst(Effect.sleep(500)));

/** Native supplies its endpoint, actor headers, entropy and SQLite adapter. */
export const application = (headers: Readonly<Record<string, string>>) =>
  Layer.unwrap(
    Effect.try({
      try: () => {
        const origin: unknown = Constants.expoConfig?.extra?.['apiOrigin'];
        return ClientApplication.layer(packages, {
          url: syncUrl(typeof origin === 'string' ? origin : undefined),
          headers,
          connectionReady,
          stamps: { newId: randomUUID, now: deviceStamps.now },
        }).pipe(Layer.provide(ClientDatabase.layer(openLocalDatabase('app'))));
      },
      catch: (cause) => new ClientConfigurationError({ cause }),
    }),
  );
