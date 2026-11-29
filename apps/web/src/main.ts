import { Command, Component, Router, UiSchema } from '@effect/ui';

import '@/global.css';
import { BrowserHost, BrowserRouter, Html } from '@effect/ui/html';
import { Button, Screen } from '@repo/design-system/ui/web';
import { ClientSync } from '@repo/sync/ui/client';
import { ReportLog } from '@repo/sync/ui/report-log';
import { Effect, Layer, Schema } from 'effect';

import { startClient } from '@/lib/start';
import { App } from '@/src/app';
import { AppRoute } from '@/src/routes';

const RetryMessage = UiSchema.TaggedEnum({ ClickedRetry: {} });
const Reload = Command.make('Reload', {}, () =>
  Effect.sync(() => location.reload()).pipe(Effect.as(Component.noop)),
);
const StartFailure = Html.component({
  name: 'StartFailure',
  props: Schema.Struct({ reason: Schema.String }),
  model: Schema.Null,
  message: RetryMessage,
}).make({
  init: () => null,
  update: { ClickedRetry: ($) => $.run(Reload.make()) },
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

const Main = Effect.scoped(
  Effect.gen(function* () {
    const started = yield* Effect.tryPromise({
      try: startClient,
      catch: (cause) => (cause instanceof Error ? cause.message : String(cause)),
    }).pipe(Effect.result);
    if (started._tag === 'Failure') {
      return yield* Layer.launch(
        BrowserHost.mount(StartFailure, { reason: started.failure }, element),
      );
    }
    const { pool, reports, dispose } = started.success;
    yield* Effect.addFinalizer(() => Effect.promise(dispose));
    return yield* Layer.launch(
      BrowserHost.mount(
        App,
        Router.currentRoute(AppRoute).pipe(Effect.map((route) => ({ route }))),
        element,
      ).pipe(
        Layer.provide(Layer.merge(ClientSync.layer(pool), ReportLog.layer(reports))),
        Layer.provide(BrowserRouter.layer({ routes: AppRoute })),
      ),
    );
  }),
);
Main.pipe(Effect.runFork);
