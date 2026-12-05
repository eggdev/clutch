import type { BarChartOptions } from '@repo/design-system/ui/chart-options';
import { CartesianChart } from '@repo/design-system/ui/native/internal/cartesian-chart';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function BarChart<M>(h: ThemedH<M>, { name }: BarChartOptions) {
  return CartesianChart(h, name);
}
