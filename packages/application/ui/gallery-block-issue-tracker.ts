import { simulator } from '@repo/application/ui/gallery-simulator';
import { sampleIssues } from '@repo/design-system/fixtures/issue-tracker';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** What the issue tracker sample asks its stand-in server: open an issue, or load the list again. */
export const IssueIntent = UiSchema.TaggedEnum({ Opened: { id: Schema.String }, Retried: {} });

const IssueData = Schema.Struct({
  status: Schema.Literals(['ready', 'loading', 'error']),
  opened: Schema.String,
});

/** Opening shows which issue opened at once; a retry loads for 700 ms, then the list arrives. */
export const issueSample = simulator({
  name: 'GalleryBlockIssueTracker',
  data: IssueData,
  intent: IssueIntent,
  delayMs: 700,
  asked: (data, intent) =>
    IssueIntent.match(intent, {
      Opened: ({ id }) => ({ ...data, opened: id }),
      Retried: () => ({ ...data, status: 'loading' as const }),
    }),
  answer: (data) => ({ data: { ...data, status: 'ready' as const } }),
});

export const issueInitial = (status: 'ready' | 'error' = 'ready') => ({
  initial: { status, opened: '' },
});

export const issueData = {
  label: 'Cycle 24 issues',
  issues: sampleIssues,
  emptyMessage: 'No issues in this cycle yet.',
  errorMessage: 'Could not load the issues. Check your connection and try again.',
};
