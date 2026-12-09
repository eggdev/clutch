import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockKpiDrilldownMeta = {
  component: 'BlockKpiDrilldown',
  whenNotToUse: [],
  aliases: ['kpi tiles', 'metric tiles', 'stat drilldown'],
  example:
    "BlockKpiDrilldown(h, { title: 'Clinic activity', subtitle: kpiSubtitleFor(days), metrics: kpiMetricsFor(days), ranges: kpiRanges, range, breakdownTitle: 'By clinic', breakdownLabel: 'Clinic', breakdownTotalLabel: 'All clinics', status: loadStatus(model.data.status), empty: { title: 'No activity yet' }, onRangeChange: (view) => activity.ask(LoadIntent.Changed({ view })), onRetry: () => activity.ask(LoadIntent.Retried()) })",
} satisfies ComponentMeta;
