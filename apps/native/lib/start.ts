import * as Native from '@effect/ui-native/Native';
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

/**
 * A dev build reads its run settings from the launch arguments, which iOS
 * keeps in the device settings. `devOrganization` names its organization, and
 * goes out as a header. In a dev build only, `devApiOrigin` names the API, as
 * a native journey on a pool device reaches it at the device port of the build
 * machine. See docs/contributing/setup/native.md#the-dev-server-link.
 */
const devSettings = Native.Device.useSync((device) => {
  const settings = device.module('SettingsManager')?.getConstants?.().settings;
  const text = (name: string): string | undefined => {
    const value: unknown = settings?.[name];
    return typeof value === 'string' && value ? value : undefined;
  };
  const organization = text('devOrganization');
  return {
    headers: organization ? { 'x-dev-organization-id': organization } : {},
    origin: __DEV__ ? text('devApiOrigin') : undefined,
  };
});

/** Native supplies its endpoint, actor headers, entropy and SQLite adapter. */
export const application = Layer.unwrap(
  devSettings.pipe(
    Effect.flatMap(({ headers, origin: override }) =>
      Effect.try({
        try: () => {
          const origin: unknown = override ?? Constants.expoConfig?.extra?.['apiOrigin'];
          return ClientApplication.layer(packages, {
            url: syncUrl(typeof origin === 'string' ? origin : undefined),
            headers,
            connectionReady,
            stamps: { newId: randomUUID, now: deviceStamps.now },
          }).pipe(Layer.provide(ClientDatabase.layer(openLocalDatabase('app'))));
        },
        catch: (cause) => new ClientConfigurationError({ cause }),
      }),
    ),
  ),
);
