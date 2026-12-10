import {
  ModelPickerIntent as Intent,
  modelPickerData as data,
  modelPickerInitial,
  modelPickerSample as sample,
} from '@repo/application/ui/gallery-block-model-picker';
import { retryInitial, retrySample, retryState } from '@repo/application/ui/gallery-block-retry';
import { BlockModelPicker } from '@repo/design-system/ui/web/block-model-picker';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const Live = Html.component(sample.spec).make({
  ...sample.state,
  view: (h, model) =>
    BlockModelPicker(h, {
      key: 'model-picker',
      ...data,
      modelId: model.data.modelId,
      effort: model.data.effort,
      pending: sample.pending(model, () => true),
      onModelChange: (id) => sample.ask(Intent.ModelChanged({ id })),
      onEffortChange: (id) => sample.ask(Intent.EffortChanged({ id })),
    }),
});

const failing = retrySample('GalleryBlockModelPickerRetry');

/** The models fail to load; Try again loads them. */
const Failing = Html.component(failing.spec).make({
  ...failing.state,
  view: (h, model) =>
    BlockModelPicker(h, {
      ...data,
      ...retryState(
        failing,
        model,
        'The models did not load. Check your connection and try again.',
      ),
    }),
});

export function galleryBlockModelPicker<M>(h: Html.H<M>) {
  return {
    'block-model-picker': () =>
      blockStates(
        h,
        Live(h, { key: 'model-picker-live', props: modelPickerInitial }),
        BlockModelPicker(h, { key: 'model-picker-loading', ...data, status: 'loading' }),
        Failing(h, { key: 'model-picker-error', props: retryInitial }),
        BlockModelPicker(h, { key: 'model-picker-empty', ...data, models: [] }),
      ),
  };
}
