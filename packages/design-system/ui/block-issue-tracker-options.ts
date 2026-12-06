import type { Issue } from '@repo/design-system/ui/block-issue-tracker-data';

/** The options of `BlockIssueTracker`. Web and native take the same shape. */
export type BlockIssueTrackerOptions = {
  /** Tells two issue tables in one view apart. */
  readonly key?: string | undefined;
  readonly issues?: ReadonlyArray<Issue> | undefined;
  readonly className?: string | undefined;
};
