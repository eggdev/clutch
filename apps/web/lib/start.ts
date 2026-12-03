import { ClientApplication } from '@repo/application/ui/client';
import { ClientConfigurationError } from '@repo/application/ui/client-error';
import { webCacheLayer } from '@repo/sync/runtime/cache';
import { Effect, Layer } from 'effect';

import { connectionReady } from '@/lib/connection-schedule';
import { packages } from '@/lib/packages';
import { syncUrl } from '@/lib/server';

/** The browser contributes Web Storage KeyValueStore and endpoint configuration. */
export const application = Layer.unwrap(
  Effect.try({
    try: () =>
      ClientApplication.layer(packages, { url: syncUrl(), connectionReady }).pipe(
        Layer.provide(webCacheLayer),
      ),
    catch: (cause) => new ClientConfigurationError({ cause }),
  }),
);
