import type { TooltipChartOptions } from '@repo/design-system/ui/chart-options';
import { CartesianChart } from '@repo/design-system/ui/web/internal/cartesian-chart';
import type { Html } from 'effect/ui/html';

export function TooltipChart<M>(h: Html.H<M>, { name }: TooltipChartOptions) {
  return CartesianChart(h, name);
}
