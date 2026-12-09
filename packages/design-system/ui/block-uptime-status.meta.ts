import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockUptimeStatusMeta = {
  component: 'BlockUptimeStatus',
  whenNotToUse: [],
  aliases: ['status page', 'uptime strips', 'service health'],
  example:
    "BlockUptimeStatus(h, { key: 'uptime', subtitle: 'Fernhill status, last 90 days', services, incidents, start: uptimeStart, days: uptimeDays, responseTimes: uptimeResponseTimes, empty: { title: 'No services yet' } })",
} satisfies ComponentMeta;
