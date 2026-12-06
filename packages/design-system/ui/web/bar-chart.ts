import type { BarChartOptions } from '@repo/design-system/ui/chart-options';
import { CartesianChart } from '@repo/design-system/ui/web/internal/cartesian-chart';
import type { Html } from 'effect/ui/html';

export function BarChart<M>(h: Html.H<M>, { name }: BarChartOptions) {
  return CartesianChart(h, name);
}
