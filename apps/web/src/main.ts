import { Router } from '@effect/ui';

import '@/global.css';
import { BrowserHost, BrowserRouter } from '@effect/ui/html';
import { clientLifetime } from '@repo/application/ui/client';
import { AppRoute } from '@repo/application/ui/routes';
import { showStartFailure } from '@repo/application/ui/web';
import { Effect, Layer } from 'effect';

import { registerServiceWorker } from '@/lib/service-worker';
import { application } from '@/lib/start';
import { App } from '@/src/app';

const element = document.querySelector('#app');
if (!element) {
  throw new Error('The app mount element is missing.');
}

registerServiceWorker();
clientLifetime(
  application,
  Layer.launch(
    BrowserHost.mount(
      App,
      Router.currentRoute(AppRoute).pipe(Effect.map((route) => ({ route }))),
      element,
    ).pipe(Layer.provide(BrowserRouter.layer({ routes: AppRoute }))),
  ),
  showStartFailure(element),
).pipe(
  Effect.tap(() => Effect.sync(() => location.assign('/'))),
  Effect.runFork,
);
