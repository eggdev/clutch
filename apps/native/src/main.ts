import { UiSchema } from '@effect/ui';
import '@effect/ui-native/networking';
import * as Native from '@effect/ui-native/Native';
import * as NativeApp from '@effect/ui-native/NativeApp';
import * as NativeRouter from '@effect/ui-native/NativeRouter';
import { clientLifetime } from '@repo/application/ui/client';
import { AppRoute } from '@repo/application/ui/routes';
import { Button, Text } from '@repo/design-system/ui/native';
import { nativeTokens } from '@repo/design-system/ui/native-tokens';
import { Deferred, Effect, Layer, Schema } from 'effect';

import { application } from '@/lib/start';
import { App } from '@/src/app';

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
        Text(h, nativeTokens.light)
          .prop('role', 'alert')
          .children(`The app could not start: ${h.props.reason}`),
        Button(h, nativeTokens.light, { label: 'Try again', onPress: Retry.ClickedRetry() }),
      ),
});

const failure = (reason: string) =>
  Effect.scoped(
    Effect.gen(function* () {
      const retry = yield* Deferred.make<null>();
      yield* NativeApp.mountEffect(
        StartFailure,
        { reason },
        {
          onEmit: () => Effect.runSync(Deferred.succeed(retry, null)),
        },
      );
      yield* Deferred.await(retry);
    }),
  );
const attempt = Effect.gen(function* () {
  const headers = yield* Native.Device.useSync((device) => {
    const organization: unknown = device.module('SettingsManager')?.getConstants?.()
      .settings?.devOrganization;
    return typeof organization === 'string' && organization
      ? { 'x-dev-organization-id': organization }
      : {};
  });
  yield* clientLifetime(
    application(headers),
    NativeApp.mountEffect(App, NativeRouter.props(AppRoute)).pipe(
      Effect.provide(
        NativeRouter.layer({ routes: AppRoute, prefixes: ['clutch://', 'clutch-dev://'] }),
      ),
      Effect.andThen(Effect.never),
    ),
    failure,
  );
});
NativeApp.register(Layer.effectDiscard(attempt.pipe(Effect.forever)));
