import { ClientApplication } from '@repo/application/ui/client';
import { ClientConfigurationError } from '@repo/application/ui/client-error';
import { openLocalDatabase } from '@repo/sync/runtime/local-database';
import { ClientDatabase } from '@repo/sync/ui/client-database';
import { Effect, Layer } from 'effect';

import { connectionReady } from '@/lib/connection-schedule';
import { packages } from '@/lib/packages';
import { syncUrl } from '@/lib/server';

/** The browser contributes storage and endpoint configuration to the shared application. */
export const application = Layer.unwrap(
  Effect.try({
    try: () =>
      ClientApplication.layer(packages, { url: syncUrl(), connectionReady }).pipe(
        Layer.provide(ClientDatabase.layer(openLocalDatabase('app'))),
      ),
    catch: (cause) => new ClientConfigurationError({ cause }),
  }),
);
