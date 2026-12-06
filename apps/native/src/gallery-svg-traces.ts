import * as Native from '@effect/ui-native/Native';
import { AnimatedSignature } from '@repo/design-system/ui/native/animated-signature';
import { AppleHello } from '@repo/design-system/ui/native/apple-hello';
import { Button } from '@repo/design-system/ui/native/button';
import { LogoTraceLoader } from '@repo/design-system/ui/native/logo-trace-loader';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const stage = (surface: string) =>
  ({
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    minHeight: 248,
    paddingVertical: 24,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: surface,
  }) as const;

const ReplayMessage = UiSchema.TaggedEnum({ Replayed: {} });

const SignatureDemo = Native.component({
  name: 'GalleryAnimatedSignatureDemo',
  reads: nativeThemeReads,
  model: Schema.Struct({ replay: Schema.Number }),
  message: ReplayMessage,
}).make({
  init: () => ({ replay: 0 }),
  update: { Replayed: ($) => $.evolve({ replay: $.model.replay + 1 }) },
  view: (h, model) =>
    h.view.style(stage(h.reads.theme.surface)).children(
      h.view.style({ width: '100%', alignItems: 'flex-end', gap: 16 }).children(
        AnimatedSignature(h, { key: 'signature', replay: model.replay }),
        Button(h, {
          label: 'Replay signature',
          variant: 'outline',
          size: 'sm',
          onPress: ReplayMessage.Replayed(),
        }),
      ),
    ),
});

const HelloDemo = Native.component({
  name: 'GalleryAppleHelloDemo',
  reads: nativeThemeReads,
  model: Schema.Struct({ replay: Schema.Number }),
  message: ReplayMessage,
}).make({
  init: () => ({ replay: 0 }),
  update: { Replayed: ($) => $.evolve({ replay: $.model.replay + 1 }) },
  view: (h, model) =>
    h.view.style(stage(h.reads.theme.surface)).children(
      h.view.style({ width: '100%', alignItems: 'center', gap: 20 }).children(
        AppleHello(h, { key: 'hello', replay: model.replay }),
        Button(h, {
          label: 'Replay hello',
          variant: 'outline',
          size: 'sm',
          onPress: ReplayMessage.Replayed(),
        }),
      ),
    ),
});

const LoaderMessage = UiSchema.TaggedEnum({ Finished: {}, Replayed: {} });

const LoaderDemo = Native.component({
  name: 'GalleryLogoTraceLoaderDemo',
  reads: nativeThemeReads,
  model: Schema.Struct({ loading: Schema.Boolean }),
  message: LoaderMessage,
}).make({
  init: () => ({ loading: true }),
  update: {
    Finished: ($) => $.evolve({ loading: false }),
    Replayed: ($) => $.evolve({ loading: true }),
  },
  view: (h, model) =>
    h.view.style(stage(h.reads.theme.surface)).children(
      h.view.style({ alignItems: 'center', gap: 20 }).children(
        LogoTraceLoader(h, { key: 'loader', loading: model.loading }),
        h.view
          .style({ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 })
          .children(
            Button(h, {
              label: 'Finish loading',
              variant: 'outline',
              size: 'sm',
              onPress: LoaderMessage.Finished(),
            }),
            Button(h, {
              label: 'Replay',
              variant: 'outline',
              size: 'sm',
              onPress: LoaderMessage.Replayed(),
            }),
          ),
      ),
    ),
});

export function gallerySvgTraces<M>(h: ThemedH<M>) {
  return {
    'animated-signature': () => SignatureDemo(h, { key: 'gallery-animated-signature' }),
    'apple-hello': () => HelloDemo(h, { key: 'gallery-apple-hello' }),
    'logo-trace-loader': () => LoaderDemo(h, { key: 'gallery-logo-trace-loader' }),
  };
}
