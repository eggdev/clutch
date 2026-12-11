import * as Native from '@effect/ui-native/Native';
import {
  LeadIntent as Intent,
  leadData as data,
  leadInitial,
  leadSample as sample,
} from '@repo/application/ui/gallery-block-lead-scoring';
import { retryInitial, retrySample, retryState } from '@repo/application/ui/gallery-block-retry';
import { blockLeadScoring } from '@repo/design-system/ui/native/block-lead-scoring';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

import { blockStates } from '@/src/gallery-block-states';

const Live = Native.component({ ...sample.spec, reads: nativeThemeReads }).make({
  ...sample.state,
  view: (h, model) =>
    blockLeadScoring(h, {
      key: 'lead-scoring',
      ...data,
      leads: model.data.leads,
      rescoring: model.data.rescoring,
      sentIds: model.data.sentIds,
      pendingSendIds: model.data.leads
        .filter((lead) => sample.pending(model, (i) => i._tag === 'Send' && i.id === lead.id))
        .map((lead) => lead.id),
      onRescore: () => sample.ask(Intent.Rescore()),
      onStopRescore: () => sample.ask(Intent.Stop()),
      onSend: (id) => sample.ask(Intent.Send({ id })),
    }),
});

const failing = retrySample('NativeGalleryBlockLeadScoringRetry');

/** The leads fail to load; Try again loads them. */
const Failing = Native.component({ ...failing.spec, reads: nativeThemeReads }).make({
  ...failing.state,
  view: (h, model) =>
    blockLeadScoring(h, {
      ...data,
      ...retryState(failing, model, 'The leads did not load. Check your connection and try again.'),
    }),
});

export function galleryBlockLeadScoring<M>(h: ThemedH<M>) {
  return {
    'block-lead-scoring': () =>
      blockStates(
        h,
        Live(h, { key: 'lead-scoring-live', props: leadInitial }),
        blockLeadScoring(h, { key: 'lead-scoring-loading', ...data, status: 'loading' }),
        Failing(h, { key: 'lead-scoring-error', props: retryInitial }),
        blockLeadScoring(h, { key: 'lead-scoring-empty', ...data, leads: [] }),
      ),
  };
}
