import type { LineName } from '@repo/design-system/ui/classic-chart-names';

export function lineDemos<T>(render: (name: LineName) => T) {
  return {
    'chart-line': () => render('chart-line'),
    'chart-line-dots': () => render('chart-line-dots'),
    'chart-line-dots-colors': () => render('chart-line-dots-colors'),
    'chart-line-dots-custom': () => render('chart-line-dots-custom'),
    'chart-line-interactive': () => render('chart-line-interactive'),
    'chart-line-label': () => render('chart-line-label'),
    'chart-line-label-custom': () => render('chart-line-label-custom'),
    'chart-line-linear': () => render('chart-line-linear'),
    'chart-line-multiple': () => render('chart-line-multiple'),
    'chart-line-step': () => render('chart-line-step'),
  } satisfies Record<LineName, () => T>;
}
