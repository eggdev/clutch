import type { AreaName } from '@repo/design-system/ui/classic-chart-names';

export function areaDemos<T>(render: (name: AreaName) => T) {
  return {
    'chart-area': () => render('chart-area'),
    'chart-area-axes': () => render('chart-area-axes'),
    'chart-area-gradient': () => render('chart-area-gradient'),
    'chart-area-icons': () => render('chart-area-icons'),
    'chart-area-interactive': () => render('chart-area-interactive'),
    'chart-area-legend': () => render('chart-area-legend'),
    'chart-area-linear': () => render('chart-area-linear'),
    'chart-area-stacked': () => render('chart-area-stacked'),
    'chart-area-stacked-expand': () => render('chart-area-stacked-expand'),
    'chart-area-step': () => render('chart-area-step'),
  } satisfies Record<AreaName, () => T>;
}
