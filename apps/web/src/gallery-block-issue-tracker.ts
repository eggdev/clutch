import {
  IssueIntent as Intent,
  issueData,
  issueInitial,
  issueSample as sample,
} from '@repo/application/ui/gallery-block-issue-tracker';
import { BlockIssueTracker } from '@repo/design-system/ui/web/block-issue-tracker';
import { Muted } from '@repo/design-system/ui/web/typography';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const Live = Html.component(sample.spec).make({
  ...sample.state,
  view: (h, model) =>
    h.div.children(
      BlockIssueTracker(h, {
        key: 'issue-tracker',
        ...issueData,
        status: model.data.status,
        onOpen: (id) => sample.ask(Intent.Opened({ id })),
        onRetry: sample.ask(Intent.Retried()),
      }),
      model.data.opened === ''
        ? ''
        : Muted(h).attr('role', 'status').children(`Opened ${model.data.opened}`),
    ),
});

/** The issues, which open on press, then the loading, error (with a working retry) and empty states. */
export function galleryBlockIssueTracker<M>(h: Html.H<M>) {
  return {
    'block-issue-tracker': () =>
      blockStates(
        h,
        Live(h, { key: 'live', props: issueInitial() }),
        BlockIssueTracker(h, { key: 'loading', ...issueData, status: 'loading' }),
        Live(h, { key: 'error', props: issueInitial('error') }),
        BlockIssueTracker(h, { key: 'empty', ...issueData, issues: [] }),
      ),
  };
}
