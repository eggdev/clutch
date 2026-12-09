import { StatCard } from '@repo/design-system/ui/web/stat-card';
import type { Html } from 'effect/ui/html';
import { Activity, TrendingUp } from 'lucide';

export function galleryStatCard<M>(h: Html.H<M>) {
  return {
    'stat-card': () =>
      h.div
        .attrs({
          style: 'display:grid;width:960px;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px',
        })
        .children(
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
