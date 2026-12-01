import '@effect/ui-native/networking';
import * as NativeApp from '@effect/ui-native/NativeApp';
import * as NativeRouter from '@effect/ui-native/NativeRouter';
import { clientLifetime } from '@repo/application/ui/client';
import { showStartFailure } from '@repo/application/ui/native';
import { AppRoute } from '@repo/application/ui/routes';
import { Effect, Layer } from 'effect';

import { application } from '@/lib/start';
import { App, routed } from '@/src/app';

NativeApp.register(
  Layer.effectDiscard(
    clientLifetime(
      application,
      routed(NativeApp.mountEffect(App, NativeRouter.props(AppRoute))),
      showStartFailure,
    ).pipe(Effect.forever),
  ),
);
