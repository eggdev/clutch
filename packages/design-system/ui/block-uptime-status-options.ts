import { blockStatusLabels } from '@repo/design-system/ui/block-analytics';
import type { BlockStatusLabels } from '@repo/design-system/ui/block-analytics';
import type { Status } from '@repo/design-system/ui/block-colors';

/** One monitored service: its uptime over the strips' days, its status now and its latest response times. */
export type UptimeService = {
  readonly id: string;
  readonly name: string;
  /** Uptime over the days shown, in percent. */
  readonly uptime: number;
  readonly status: Status;
  /** Response time in milliseconds at each of `responseTimes`. */
  readonly response: ReadonlyArray<number>;
};

/** An incident on one service on one day. */
export type UptimeIncident = {
  readonly id: string;
  /** The `id` of its service. */
  readonly service: string;
  /** Its day, as an ISO date such as `2026-10-24`. */
  readonly date: string;
  readonly status: Exclude<Status, 'good'>;
  readonly title: string;
  readonly minutes: number;
  /** Its start time of day, `HH:MM`. */
  readonly started: string;
  readonly effect: string;
};

/**
 * The words of the block, with English defaults. A template fills `{service}`,
 * `{n}`, `{days}`, `{date}`, `{minutes}` and `{ms}`.
 */
export type BlockUptimeStatusLabels = BlockStatusLabels & {
  readonly good: string;
  readonly watch: string;
  readonly risk: string;
  readonly allGood: string;
  readonly serviceDown: string;
  readonly serviceChart: string;
  readonly stripHelp: string;
  readonly uptimeOver: string;
  readonly today: string;
  readonly minutesShort: string;
  readonly minutesLong: string;
  readonly responseTime: string;
  readonly averaged: string;
  readonly chartHelp: string;
  readonly incidents: string;
  readonly allIncidents: string;
  readonly service: string;
  readonly date: string;
  readonly started: string;
  readonly resolved: string;
  readonly length: string;
  readonly statusWord: string;
  readonly showInChart: string;
};

export const uptimeStatusLabels: BlockUptimeStatusLabels = {
  ...blockStatusLabels,
  good: 'Good',
  watch: 'Watch',
  risk: 'At risk',
  allGood: 'All {n} services good',
  serviceDown: '{service} at risk',
  serviceChart: 'Service shown in the response time chart',
  stripHelp:
    '{service}, last {days} days. Arrow keys read each day. Enter shows this service in the chart.',
  uptimeOver: '% uptime over {days} days',
  today: 'Today',
  minutesShort: '{minutes} min',
  minutesLong: '{minutes} minutes',
  responseTime: 'Response time',
  averaged: '{service} averaged',
  chartHelp: '{service} response time. Use the arrow keys to read each point.',
  incidents: 'Incidents',
  allIncidents: 'All incidents',
  service: 'Service',
  date: 'Date',
  started: 'Started',
  resolved: 'Resolved',
  length: 'Length',
  statusWord: 'Status',
  showInChart: 'Show {service} in the chart',
};

/** The options of `BlockUptimeStatus`. Web and native take the same shape. */
export type BlockUptimeStatusOptions = {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
};
