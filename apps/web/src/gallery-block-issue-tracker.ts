import {
  IssueIntent as Intent,
  issueData,
  issueHref,
  issueInitial,
  issueSample as sample,
} from '@repo/application/ui/gallery-block-issue-tracker';
import { blockIssueTracker } from '@repo/design-system/ui/web/block-issue-tracker';
import { muted } from '@repo/design-system/ui/web/typography';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const Live = Html.component(sample.spec).make({
  ...sample.state,
  view: (h, model) =>
    h.div.children(
      blockIssueTracker(h, {
        key: 'issue-tracker',
        ...issueData,
        issues: model.data.empty ? [] : issueData.issues,
        status: model.data.status,
        href: issueHref,
        emptyAction: { label: 'Create issue', onPress: sample.ask(Intent.Created()) },
        onOpen: (id) => sample.ask(Intent.Opened({ id })),
        onRetry: sample.ask(Intent.Retried()),
      }),
      model.data.opened === ''
        ? ''
        : muted(h).attr('role', 'status').children(`Opened ${model.data.opened}`),
    ),
});

/** The issues, which open on press, then the loading, error (with a working retry) and empty (with Create issue) states. */
export function galleryBlockIssueTracker<M>(h: Html.H<M>) {
  return {
    'block-issue-tracker': () =>
      blockStates(
        h,
        Live(h, { key: 'live', props: issueInitial() }),
        blockIssueTracker(h, { key: 'loading', ...issueData, status: 'loading' }),
        Live(h, { key: 'error', props: issueInitial('error') }),
        Live(h, { key: 'empty', props: issueInitial('ready', true) }),
      ),
  };
}
