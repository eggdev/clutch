import { Router, UiSchema } from '@effect/ui';

import '@/global.css';
import { BrowserHost, BrowserRouter, Html } from '@effect/ui/html';
import { clientLifetime } from '@repo/application/ui/client';
import { AppRoute } from '@repo/application/ui/routes';
import { Button, Screen } from '@repo/design-system/ui/web';
import { Deferred, Effect, Layer, Schema } from 'effect';

import { registerServiceWorker } from '@/lib/service-worker';
import { application } from '@/lib/start';
import { App } from '@/src/app';

const RetryMessage = UiSchema.TaggedEnum({ ClickedRetry: {} });
const StartFailure = Html.component({
  name: 'StartFailure',
  props: Schema.Struct({ reason: Schema.String }),
  model: Schema.Null,
  message: RetryMessage,
  events: RetryMessage,
}).make({
  init: () => null,
  update: { ClickedRetry: ($) => $.emit(RetryMessage.ClickedRetry()) },
  view: (h) =>
    Screen(h).children(
      h.p.attr('role', 'alert').children(`The app could not start: ${h.props.reason}`),
      Button(h, { primary: true, onPress: RetryMessage.ClickedRetry() }).children('Try again'),
    ),
});

const element = document.querySelector('#app');
if (!element) {
  throw new Error('The app mount element is missing.');
}

const failure = (reason: string) =>
  Effect.scoped(
    Effect.gen(function* () {
      const retry = yield* Deferred.make<null>();
      yield* BrowserHost.mount(StartFailure, { reason }, element, {
        onEmit: () => Effect.runSync(Deferred.succeed(retry, null)),
      }).pipe(Layer.launch, Effect.forkScoped);
      yield* Deferred.await(retry);
    }),
  );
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
  failure,
).pipe(
  Effect.tap(() => Effect.sync(() => location.assign('/'))),
  Effect.runFork,
);
