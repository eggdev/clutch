import { hueColors } from '@repo/design-system/ui/block-colors';

type IssueStatus = 'In Progress' | 'In Review' | 'Todo' | 'Done';

export type IssueDotTone = 'red' | 'orange' | 'yellow' | 'muted';

export type Issue = {
  readonly key: string;
  readonly title: string;
  readonly status: IssueStatus;
  readonly assignee: string;
  readonly tone: IssueDotTone;
};

export const defaultIssues: ReadonlyArray<Issue> = [
  {
    key: 'ENG-142',
    title: 'Implement OAuth2 flow',
    status: 'In Progress',
    assignee: 'M',
    tone: 'red',
  },
  {
    key: 'ENG-141',
    title: 'Fix sidebar scroll on mobile',
    status: 'In Review',
    assignee: 'J',
    tone: 'orange',
  },
  {
    key: 'ENG-139',
    title: 'Add dark mode for email templates',
    status: 'Todo',
    assignee: 'A',
    tone: 'yellow',
  },
  {
    key: 'ENG-137',
    title: 'Refactor auth middleware',
    status: 'Todo',
    assignee: 'M',
    tone: 'muted',
  },
  {
    key: 'ENG-134',
    title: 'Update Figma tokens export script',
    status: 'Done',
    assignee: 'T',
    tone: 'muted',
  },
];

export const issueDotColors: Readonly<Record<Exclude<IssueDotTone, 'muted'>, string>> = {
  red: hueColors.rose.fill,
  orange: hueColors.orange.fill,
  yellow: hueColors.amber.fill,
};
