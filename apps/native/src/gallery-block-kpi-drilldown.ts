import { BlockKpiDrilldown } from '@repo/design-system/ui/native/block-kpi-drilldown';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryBlockKpiDrilldown<M>(h: ThemedH<M>) {
  return {
    'block-kpi-drilldown': () => BlockKpiDrilldown(h, { key: 'kpi-drilldown' }),
  };
}
