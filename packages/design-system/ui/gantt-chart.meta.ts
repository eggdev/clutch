import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const ganttChartMeta = {
  component: 'GanttChart',
  whenNotToUse: [],
  aliases: ['timeline', 'project plan', 'roadmap'],
  example:
    "GanttChart(h, { key: 'gantt-chart', today: now, tasks, defaultScale: 'month', label: 'Project plan' })",
} satisfies ComponentMeta;
