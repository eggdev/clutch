import type { LineChartOptions } from '@repo/design-system/ui/chart-options';
import { CartesianChart } from '@repo/design-system/ui/web/internal/cartesian-chart';
import type { Html } from 'effect/ui/html';

export function LineChart<M>(h: Html.H<M>, { name }: LineChartOptions) {
  return CartesianChart(h, name);
}
