import * as Native from '@effect/ui-native/Native';
import { SignaturePadStrokesSchema } from '@repo/design-system/ui/ix-signature-pad-state';
import { IxLikeBurst } from '@repo/design-system/ui/native/ix-like-burst';
import { IxLoadingButton } from '@repo/design-system/ui/native/ix-loading-button';
import {
  IxSignaturePad,
  IxSignaturePadPreview,
} from '@repo/design-system/ui/native/ix-signature-pad';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const SignatureDemoMessage = UiSchema.TaggedEnum({
  ValueChanged: { count: Schema.Number },
  Saved: { strokes: SignaturePadStrokesSchema },
});

const SignaturePadDemo = Native.component({
  name: 'GalleryIxSignaturePadDemo',
  reads: nativeThemeReads,
  model: Schema.Struct({
    count: Schema.Number,
    saved: SignaturePadStrokesSchema,
  }),
  message: SignatureDemoMessage,
}).make({
  init: () => ({ count: 0, saved: [] }),
  update: {
    ValueChanged: ($, { count }) => $.evolve({ count }),
    Saved: ($, { strokes }) => $.evolve({ saved: strokes }),
  },
  view: (h, model) => {
    const { fgMuted, line, surface } = h.reads.theme;
    return h.view.style({ width: 420, maxWidth: '100%', gap: 12 }).children(
      IxSignaturePad(h, {
        key: 'main',
        onValueChange: (value) => SignatureDemoMessage.ValueChanged({ count: value.length }),
        onSave: (strokes) => SignatureDemoMessage.Saved({ strokes }),
      }),
      h.text
        .style({ color: fgMuted, fontSize: 12, lineHeight: 16 })
        .children(`Strokes: ${model.count}`),
      h.view
        .style({
          minHeight: 64,
          justifyContent: 'center',
          paddingHorizontal: 12,
          borderRadius: 6,
          borderWidth: 1,
          borderColor: line,
          backgroundColor: surface,
        })
        .children(
          model.saved.length === 0
            ? h.text
                .style({ color: fgMuted, fontSize: 12, lineHeight: 16 })
                .children('No saved signature')
            : IxSignaturePadPreview(h, { strokes: model.saved, height: 40 }),
        ),
    );
  },
});

const delay = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
const saveAction = () => delay(80);
const failAction = async () => {
  await delay(80);
  throw new Error('Publish failed');
};

const LoadingDemoMessage = UiSchema.TaggedEnum({
  Succeeded: {},
  Failed: {},
});

const LoadingButtonDemo = Native.component({
  name: 'GalleryIxLoadingButtonDemo',
  reads: nativeThemeReads,
  model: Schema.Struct({ successes: Schema.Number, errors: Schema.Number }),
  message: LoadingDemoMessage,
}).make({
  init: () => ({ successes: 0, errors: 0 }),
  update: {
    Succeeded: ($) => $.evolve({ successes: $.model.successes + 1 }),
    Failed: ($) => $.evolve({ errors: $.model.errors + 1 }),
  },
  view: (h, model) => {
    const { fgMuted } = h.reads.theme;
    return h.view
      .style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 })
      .children(
        IxLoadingButton(h, {
          key: 'save',
          action: saveAction,
          label: 'Save changes',
          loadingLabel: 'Saving',
          successLabel: 'Saved',
          resetAfter: 180,
          onSuccess: () => LoadingDemoMessage.Succeeded(),
        }),
        IxLoadingButton(h, {
          key: 'publish',
          action: failAction,
          label: 'Publish',
          loadingLabel: 'Publishing',
          errorLabel: 'Try again',
          resetAfter: 180,
          onError: () => LoadingDemoMessage.Failed(),
        }),
        IxLoadingButton(h, {
          key: 'disabled',
          action: saveAction,
          label: 'Disabled',
          disabled: true,
        }),
        h.text
          .style({ color: fgMuted, fontSize: 12, lineHeight: 16 })
          .children(`Saved ${model.successes} · Errors ${model.errors}`),
      );
  },
});

const LikeDemoMessage = UiSchema.TaggedEnum({
  Toggled: { liked: Schema.Boolean },
});

const LikeBurstDemo = Native.component({
  name: 'GalleryIxLikeBurstDemo',
  reads: nativeThemeReads,
  model: Schema.Struct({ toggles: Schema.Number }),
  message: LikeDemoMessage,
}).make({
  init: () => ({ toggles: 0 }),
  update: {
    Toggled: ($) => $.evolve({ toggles: $.model.toggles + 1 }),
  },
  view: (h, model) => {
    const { fgMuted } = h.reads.theme;
    return h.view
      .style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 })
      .children(
        IxLikeBurst(h, {
          key: 'plain',
          initialCount: 128,
          settle: 60,
          label: 'Like',
          activeLabel: 'Liked',
        }),
        IxLikeBurst(h, {
          key: 'saved',
          initialLiked: true,
          initialCount: 1204,
          settle: 60,
          onCommit: () => delay(40),
          onToggle: (liked) => LikeDemoMessage.Toggled({ liked }),
          label: 'Like post',
          activeLabel: 'Liked',
        }),
        IxLikeBurst(h, {
          key: 'off',
          initialCount: 9,
          label: 'Disabled like',
          disabled: true,
        }),
        h.text
          .style({ color: fgMuted, fontSize: 12, lineHeight: 16 })
          .children(`Toggles: ${model.toggles}`),
      );
  },
});

export function galleryIxActions<M>(h: ThemedH<M>) {
  return {
    'ix-signature-pad': () => SignaturePadDemo(h, { key: 'gallery-ix-signature-pad' }),
    'ix-loading-button': () => LoadingButtonDemo(h, { key: 'gallery-ix-loading-button' }),
    'ix-like-burst': () => LikeBurstDemo(h, { key: 'gallery-ix-like-burst' }),
  };
}
