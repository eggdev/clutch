import {
  LeadIntent as Intent,
  leadData as data,
  leadInitial,
  leadSample as sample,
} from '@repo/application/ui/gallery-block-lead-scoring';
import { retryInitial, retrySample, retryState } from '@repo/application/ui/gallery-block-retry';
import { blockLeadScoring } from '@repo/design-system/ui/web/block-lead-scoring';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const Live = Html.component(sample.spec).make({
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

const failing = retrySample('GalleryBlockLeadScoringRetry');

/** The leads fail to load; Try again loads them. */
const Failing = Html.component(failing.spec).make({
  ...failing.state,
  view: (h, model) =>
    blockLeadScoring(h, {
      ...data,
      ...retryState(failing, model, 'The leads did not load. Check your connection and try again.'),
    }),
});

export function galleryBlockLeadScoring<M>(h: Html.H<M>) {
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
