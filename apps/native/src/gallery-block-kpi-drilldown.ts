import * as Native from '@effect/ui-native/Native';
import {
  LoadIntent,
  loadInitial,
  loadSimulator,
  loadStatus,
} from '@repo/application/ui/gallery-analytics';
import {
  kpiMetricsFor,
  kpiRanges,
  kpiSubtitleFor,
} from '@repo/design-system/fixtures/kpi-drilldown';
import type { KpiMetric } from '@repo/design-system/ui/block-kpi-drilldown-options';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { BlockKpiDrilldown } from '@repo/design-system/ui/native/block-kpi-drilldown';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const activity = loadSimulator('NativeGalleryBlockKpiDrilldown');
const daysOf = (range: string) => kpiRanges.find((r) => r.value === range)?.days ?? 30;

const options = (metrics: ReadonlyArray<KpiMetric>, range: string) => ({
  title: 'Clinic activity',
  subtitle: kpiSubtitleFor(daysOf(range)),
  locale: 'en-US',
  metrics,
  ranges: kpiRanges,
  range,
  breakdownTitle: 'By clinic',
  breakdownLabel: 'Clinic',
  breakdownTotalLabel: 'All clinics',
  empty: { title: 'No activity yet', description: 'Bookings show here once clinics take them.' },
});

const Live = Native.component({ ...activity.spec, reads: nativeThemeReads }).make({
  ...activity.state,
  view: (h, model) =>
    BlockKpiDrilldown(h, {
      key: 'kpi-drilldown',
      ...options(kpiMetricsFor(daysOf(model.data.view)), model.data.view),
      status: loadStatus(model.data.status),
      errorMessage: 'The diary did not answer. Try again in a moment.',
      onRangeChange: (view) => activity.ask(LoadIntent.Changed({ view })),
      onRetry: () => activity.ask(LoadIntent.Retried()),
    }),
});

/** The block with activity that loads per range, then its loading, error and empty states. */
export function galleryBlockKpiDrilldown<M>(h: ThemedH<M>) {
  return {
    'block-kpi-drilldown': () =>
      h.view
        .style({ gap: nativeMetrics.spacing * 6 })
        .children(
          Live(h, { key: 'live', props: loadInitial('30') }),
          BlockKpiDrilldown(h, { key: 'loading', ...options([], '30'), status: 'loading' }),
          Live(h, { key: 'error', props: loadInitial('30', 'error') }),
          BlockKpiDrilldown(h, { key: 'empty', ...options([], '30') }),
        ),
  };
}
