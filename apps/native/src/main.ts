import { UiSchema } from '@effect/ui';
import '@effect/ui-native/networking';
import * as Native from '@effect/ui-native/Native';
import * as NativeApp from '@effect/ui-native/NativeApp';
import * as NativeRouter from '@effect/ui-native/NativeRouter';
import { Button } from '@repo/design-system/ui/native';
import { nativeTokens } from '@repo/design-system/ui/native-tokens';
import { ClientSync } from '@repo/sync/ui/client';
import { ReportLog } from '@repo/sync/ui/report-log';
import { Deferred, Effect, Layer, Schema } from 'effect';

import { fillHermesGaps } from '@/lib/hermes';
import { startClient } from '@/lib/start';
import { App } from '@/src/app';
import { AppRoute } from '@/src/routes';

const Retry = UiSchema.TaggedEnum({ ClickedRetry: {} });
const RetryEvent = UiSchema.TaggedEnum({ RequestedRetry: {} });
const StartFailure = Native.component({
  name: 'StartFailure',
  props: Schema.Struct({ reason: Schema.String }),
  model: Schema.Null,
  message: Retry,
  events: RetryEvent,
}).make({
  init: () => null,
  update: { ClickedRetry: ($) => $.emit(RetryEvent.RequestedRetry()) },
  view: (h) =>
    h.view
      .style({ flex: 1, padding: 32, justifyContent: 'center', gap: 16 })
      .children(
        h.text.prop('role', 'alert').children(`The app could not start: ${h.props.reason}`),
        Button(h, nativeTokens.light, { label: 'Try again', onPress: Retry.ClickedRetry() }),
      ),
});

fillHermesGaps();
const attempt = Effect.scoped(
  Effect.gen(function* () {
    const retry = yield* Deferred.make<null>();
    const restart = () => {
      Effect.runSync(Deferred.succeed(retry, null));
    };
    const headers = yield* Native.Device.useSync((device) => {
      const organization: unknown = device.module('SettingsManager')?.getConstants?.()
        .settings?.devOrganization;
      return typeof organization === 'string' && organization
        ? { 'x-dev-organization-id': organization }
        : {};
    });
    const started = yield* Effect.tryPromise({
      try: () => startClient(restart, headers),
      catch: (cause) => (cause instanceof Error ? cause.message : String(cause)),
    }).pipe(Effect.result);
    if (started._tag === 'Failure') {
      yield* NativeApp.mountEffect(StartFailure, { reason: started.failure }, { onEmit: restart });
    } else {
      const { pool, reports, dispose } = started.success;
      yield* Effect.addFinalizer(() => Effect.promise(dispose));
      yield* NativeApp.mountEffect(App, NativeRouter.props(AppRoute)).pipe(
        Effect.provide(
          Layer.mergeAll(
            ReportLog.layer(reports),
            ClientSync.layer(pool),
            NativeRouter.layer({ routes: AppRoute, prefixes: ['clutch://', 'clutch-dev://'] }),
          ),
        ),
      );
    }
    yield* Deferred.await(retry);
  }),
);
NativeApp.register(Layer.effectDiscard(attempt.pipe(Effect.forever)));
