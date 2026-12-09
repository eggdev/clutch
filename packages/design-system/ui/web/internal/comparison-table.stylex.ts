import * as stylex from '@stylexjs/stylex';

/** Web only: a wide grid scrolls sideways, and the table keeps its rounded border. */
export const comparisonTableWeb = stylex.create({
  scroll: { width: '100%', overflowX: 'auto' },
  table: { borderCollapse: 'separate', borderSpacing: 0 },
});
