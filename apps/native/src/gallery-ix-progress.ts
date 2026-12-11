import * as Native from '@effect/ui-native/Native';
import { Button } from '@repo/design-system/ui/native/button';
import { IxProgressBar } from '@repo/design-system/ui/native/ix-progress-bar';
import { IxReadingProgress } from '@repo/design-system/ui/native/ix-reading-progress';
import { IxTaskSteps } from '@repo/design-system/ui/native/ix-task-steps';
import { IxValueFlash } from '@repo/design-system/ui/native/ix-value-flash';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const ProgressMessage = UiSchema.TaggedEnum({
  SetValue: { value: Schema.NullOr(Schema.Number) },
});

const NativeProgressBarDemo = Native.component({
  name: 'NativeGalleryIxProgressBarDemo',
  reads: nativeThemeReads,
  model: Schema.Struct({ value: Schema.NullOr(Schema.Number) }),
  message: ProgressMessage,
}).make({
  init: () => ({ value: 25 }),
  update: { SetValue: ($, { value }) => $.evolve({ value }) },
  view: (h, model) =>
    h.view.style({ width: 420, maxWidth: '100%', gap: 20 }).children(
      IxProgressBar(h, { key: 'main', value: model.value, label: 'Uploading' }),
      IxProgressBar(h, { key: 'fixed', value: 60, label: 'Storage' }),
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
        Button(h, {
          variant: 'outline',
          size: 'sm',
          label: '0%',
          onPress: ProgressMessage.SetValue({ value: 0 }),
        }),
        Button(h, {
          variant: 'outline',
          size: 'sm',
          label: '65%',
          onPress: ProgressMessage.SetValue({ value: 65 }),
        }),
        Button(h, {
          variant: 'outline',
          size: 'sm',
          label: '100%',
          onPress: ProgressMessage.SetValue({ value: 100 }),
        }),
        Button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Indeterminate',
          onPress: ProgressMessage.SetValue({ value: null }),
        }),
      ),
    ),
});

const paragraphs = globalThis.Array.from(
  { length: 8 },
  (_, index) =>
    `Paragraph ${index + 1}. The quick brown fox jumps over the lazy dog while the reader scrolls through a long passage of text.`,
);

const ReadingMessage = UiSchema.TaggedEnum({
  SetProgress: { progress: Schema.Number },
});

const NativeReadingProgressDemo = Native.component({
  name: 'NativeGalleryIxReadingProgressDemo',
  reads: nativeThemeReads,
  model: Schema.Struct({ progress: Schema.Number }),
  message: ReadingMessage,
}).make({
  init: () => ({ progress: 0 }),
  update: { SetProgress: ($, { progress }) => $.evolve({ progress }) },
  view: (h, model) =>
    h.view.style({ width: 420, maxWidth: '100%', gap: 16 }).children(
      IxReadingProgress(h, { key: 'article', words: 440, progress: model.progress }),
      IxReadingProgress(h, {
        key: 'bare',
        label: 'Bare reading progress',
        progress: model.progress,
      }),
      h.scroll
        .style({
          height: 160,
          borderRadius: 8,
          borderWidth: 1,
          borderColor: h.reads.theme.line,
          backgroundColor: h.reads.theme.surface,
          padding: 12,
        })
        .children(
          paragraphs.map((copy, index) =>
            h.text
              .key(String(index))
              .style({ color: h.reads.theme.fg, fontSize: 13, lineHeight: 20, marginBottom: 10 })
              .children(copy),
          ),
        ),
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
        Button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Start',
          onPress: ReadingMessage.SetProgress({ progress: 0 }),
        }),
        Button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Halfway',
          onPress: ReadingMessage.SetProgress({ progress: 0.5 }),
        }),
        Button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Finish',
          onPress: ReadingMessage.SetProgress({ progress: 1 }),
        }),
      ),
    ),
});

const taskStepItems = [
  { id: 'fetch', label: 'Fetch the repository', meta: '1.2s' },
  { id: 'install', label: 'Install dependencies', meta: '8.4s' },
  { id: 'build', label: 'Build the project', meta: '21s' },
  { id: 'test', label: 'Run the test suite' },
  { id: 'deploy', label: 'Deploy to preview' },
] as const;

const TaskStepsMessage = UiSchema.TaggedEnum({
  Advanced: {},
  Failed: {},
  Reset: {},
  ToggledStep: { index: Schema.Number },
});

const NativeTaskStepsDemo = Native.component({
  name: 'NativeGalleryIxTaskStepsDemo',
  reads: nativeThemeReads,
  model: Schema.Struct({ current: Schema.Number, failed: Schema.Boolean }),
  message: TaskStepsMessage,
}).make({
  init: () => ({ current: 1, failed: false }),
  update: {
    Advanced: ($) =>
      $.evolve({ current: Math.min(taskStepItems.length, $.model.current + 1), failed: false }),
    Failed: ($) => $.evolve({ failed: true }),
    Reset: ($) => $.evolve({ current: 0, failed: false }),
    ToggledStep: ($, { index }) =>
      $.evolve({
        current: index < $.model.current ? index : index + 1,
        failed: false,
      }),
  },
  view: (h, model) =>
    h.view.style({ width: 360, maxWidth: '100%', gap: 16 }).children(
      IxTaskSteps(h, {
        key: 'run',
        steps: taskStepItems,
        current: model.current,
        failed: model.failed,
        onToggleStep: (_id, index) => TaskStepsMessage.ToggledStep({ index }),
      }),
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
        Button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Advance',
          onPress: TaskStepsMessage.Advanced(),
        }),
        Button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Fail',
          onPress: TaskStepsMessage.Failed(),
        }),
        Button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Reset',
          onPress: TaskStepsMessage.Reset(),
        }),
      ),
    ),
});

const ValueFlashMessage = UiSchema.TaggedEnum({
  Increase: {},
  Decrease: {},
  Reset: {},
});

const NativeValueFlashDemo = Native.component({
  name: 'NativeGalleryIxValueFlashDemo',
  reads: nativeThemeReads,
  model: Schema.Struct({ value: Schema.Number }),
  message: ValueFlashMessage,
}).make({
  init: () => ({ value: 1284 }),
  update: {
    Increase: ($) => $.evolve({ value: $.model.value + 35 }),
    Decrease: ($) => $.evolve({ value: Math.max(0, $.model.value - 331) }),
    Reset: ($) => $.evolve({ value: 1284 }),
  },
  view: (h, model) =>
    h.view.style({ width: 360, maxWidth: '100%', gap: 16 }).children(
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 16 }).children(
        h.text.style({ color: h.reads.theme.fgMuted, fontSize: 13 }).children('Visitors'),
        IxValueFlash(h, {
          key: 'visitors',
          value: model.value,
          label: 'Visitors',
          hold: 1800,
          format: (value) => value.toLocaleString('en-US'),
        }),
      ),
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
        Button(h, {
          variant: 'outline',
          size: 'sm',
          label: '+35',
          onPress: ValueFlashMessage.Increase(),
        }),
        Button(h, {
          variant: 'outline',
          size: 'sm',
          label: '-331',
          onPress: ValueFlashMessage.Decrease(),
        }),
        Button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Reset',
          onPress: ValueFlashMessage.Reset(),
        }),
      ),
    ),
});

export function galleryIxProgress<M>(h: ThemedH<M>) {
  return {
    'ix-progress-bar': () => NativeProgressBarDemo(h, { key: 'gallery-ix-progress-bar' }),
    'ix-reading-progress': () =>
      NativeReadingProgressDemo(h, { key: 'gallery-ix-reading-progress' }),
    'ix-task-steps': () => NativeTaskStepsDemo(h, { key: 'gallery-ix-task-steps' }),
    'ix-value-flash': () => NativeValueFlashDemo(h, { key: 'gallery-ix-value-flash' }),
  };
}
