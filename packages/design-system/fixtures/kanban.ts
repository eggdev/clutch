import type { KanbanColumn } from '@repo/design-system/ui/kanban-options';

export type SampleTask = { readonly id: string; readonly title: string; readonly tag: string };

/** Sample sprint columns for the board: invented tasks. */
export const sampleKanbanColumns: ReadonlyArray<KanbanColumn<SampleTask>> = [
  {
    id: 'backlog',
    title: 'Backlog',
    items: [
      { id: 't1', title: 'Research competitors', tag: 'Research' },
      { id: 't2', title: 'Draft launch brief', tag: 'Writing' },
      { id: 't3', title: 'Audit onboarding', tag: 'UX' },
    ],
  },
  {
    id: 'progress',
    title: 'In progress',
    items: [
      { id: 't4', title: 'Design empty states', tag: 'Design' },
      { id: 't5', title: 'Build import flow', tag: 'Build' },
    ],
  },
  {
    id: 'done',
    title: 'Done',
    items: [
      { id: 't6', title: 'Set up analytics', tag: 'Data' },
      { id: 't7', title: 'Write changelog', tag: 'Writing' },
    ],
  },
];
