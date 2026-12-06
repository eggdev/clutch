import type { BarName } from '@repo/design-system/ui/classic-chart-names';

export function barDemos<T>(render: (name: BarName) => T) {
  return {
    'chart-bar': () => render('chart-bar'),
    'chart-bar-active': () => render('chart-bar-active'),
    'chart-bar-horizontal': () => render('chart-bar-horizontal'),
    'chart-bar-interactive': () => render('chart-bar-interactive'),
    'chart-bar-label': () => render('chart-bar-label'),
    'chart-bar-label-custom': () => render('chart-bar-label-custom'),
    'chart-bar-mixed': () => render('chart-bar-mixed'),
    'chart-bar-multiple': () => render('chart-bar-multiple'),
    'chart-bar-negative': () => render('chart-bar-negative'),
    'chart-bar-stacked': () => render('chart-bar-stacked'),
  } satisfies Record<BarName, () => T>;
}
