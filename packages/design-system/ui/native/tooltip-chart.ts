import type { TooltipChartOptions } from '@repo/design-system/ui/chart-options';
import { CartesianChart } from '@repo/design-system/ui/native/internal/cartesian-chart';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function TooltipChart<M>(h: ThemedH<M>, { name }: TooltipChartOptions) {
  return CartesianChart(h, name);
}
