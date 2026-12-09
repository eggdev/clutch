import * as Native from '@effect/ui-native/Native';
import {
  IssueIntent as Intent,
  issueData,
  issueHref,
  issueInitial,
  issueSample as sample,
} from '@repo/application/ui/gallery-block-issue-tracker';
import { BlockIssueTracker } from '@repo/design-system/ui/native/block-issue-tracker';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Muted } from '@repo/design-system/ui/native/typography';

import { blockStates } from '@/src/gallery-block-states';

const Live = Native.component({ ...sample.spec, reads: nativeThemeReads }).make({
  ...sample.state,
  view: (h, model) =>
    h.view.children(
      BlockIssueTracker(h, {
        key: 'issue-tracker',
        ...issueData,
        issues: model.data.empty ? [] : issueData.issues,
        status: model.data.status,
        href: issueHref,
        emptyAction: { label: 'Create issue', onPress: sample.ask(Intent.Created()) },
        onOpen: (id) => sample.ask(Intent.Opened({ id })),
        onRetry: sample.ask(Intent.Retried()),
      }),
      model.data.opened !== '' &&
        Muted(h).prop('accessibilityLiveRegion', 'polite').children(`Opened ${model.data.opened}`),
    ),
});

/** The issues, which open on press, then the loading, error (with a working retry) and empty (with Create issue) states. */
export function galleryBlockIssueTracker<M>(h: ThemedH<M>) {
  return {
    'block-issue-tracker': () =>
      blockStates(
        h,
        Live(h, { key: 'live', props: issueInitial() }),
        BlockIssueTracker(h, { key: 'loading', ...issueData, status: 'loading' }),
        Live(h, { key: 'error', props: issueInitial('error') }),
        Live(h, { key: 'empty', props: issueInitial('ready', true) }),
      ),
  };
}
