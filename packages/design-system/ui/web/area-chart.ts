import type { AreaChartOptions } from '@repo/design-system/ui/chart-options';
import { CartesianChart } from '@repo/design-system/ui/web/internal/cartesian-chart';
import type { Html } from 'effect/ui/html';

export function AreaChart<M>(h: Html.H<M>, { name }: AreaChartOptions) {
  return CartesianChart(h, name);
}
