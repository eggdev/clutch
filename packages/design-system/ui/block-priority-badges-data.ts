import type { Priority } from '@repo/design-system/ui/block-priority-badges-options';

export type PriorityEntry = {
  readonly id: Priority;
  readonly label: string;
};

/** Ordered priority levels rendered by `BlockPriorityBadges`. */
export const PRIORITIES: ReadonlyArray<PriorityEntry> = [
  { id: 'urgent', label: 'Urgent' },
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' },
];

export const PRIORITY_COLORS: Record<
  Exclude<Priority, 'low'>,
  { readonly border: string; readonly bg: string; readonly text: string }
> = {
  urgent: {
    border: 'rgba(239, 68, 68, 0.4)',
    bg: 'rgba(239, 68, 68, 0.1)',
    text: '#f87171',
  },
  high: {
    border: 'rgba(249, 115, 22, 0.4)',
    bg: 'rgba(249, 115, 22, 0.1)',
    text: '#fb923c',
  },
  medium: {
    border: 'rgba(234, 179, 8, 0.4)',
    bg: 'rgba(234, 179, 8, 0.1)',
    text: '#facc15',
  },
};
