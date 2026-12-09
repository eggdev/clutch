import {
  explorerMetrics,
  metricRanges,
  metricStart,
} from '@repo/design-system/fixtures/metric-explorer';

/** What the gallery passes the metric explorer: the sample year, or none while loading. */
export const explorerOptions = (loaded = true) => ({
  title: 'Compare two weeks',
  subtitle: 'Fernhill clinics, updated Oct 31',
  locale: 'en-US',
  metrics: loaded ? explorerMetrics : [],
  start: metricStart,
  ranges: metricRanges,
  defaultRange: '26',
  empty: { title: 'No weeks yet', description: 'Each week shows once the clinics start booking.' },
});
