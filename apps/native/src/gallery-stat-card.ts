import { StatCard } from '@repo/design-system/ui/native/stat-card';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Activity, TrendingUp } from 'lucide';

export function galleryStatCard<M>(h: ThemedH<M>) {
  return {
    'stat-card': () =>
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 16, maxWidth: '100%' }).children(
        StatCard(h, {
          label: 'Total revenue',
          value: '$45,231.89',
          change: { value: '+20.1%', trend: 'up' },
          description: 'from last month',
          icon: TrendingUp,
        }),
        StatCard(h, {
          label: 'Active residents',
          value: 2350,
          change: { value: '-3.2%', trend: 'down' },
          description: 'since last week',
          icon: Activity,
        }),
        StatCard(h, {
          label: 'Occupancy',
          value: '94%',
          change: { value: '0.0%', trend: 'neutral' },
        }),
        StatCard(h, { label: 'Pending payouts', value: 0, status: 'loading' }),
        StatCard(h, { label: 'Refunds', value: 0, status: 'error' }),
      ),
  };
}
