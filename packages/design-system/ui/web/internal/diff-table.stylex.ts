import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const reduce = '@media (prefers-reduced-motion: reduce)';

/** Web only: the table layout, the row hover, the tint fade and the added row that expands in. */
export const diffTableWeb = stylex.create({
  table: { width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', textAlign: 'start' },
  nameColumn: { width: '34%' },
  categoryColumn: { width: '30%' },
  supplierColumn: { width: '36%' },
  headRow: { borderBottomWidth: 1, borderBottomColor: color.line },
  row: {
    borderBottomWidth: 1,
    borderBottomColor: color.line,
    backgroundColor: {
      default: color.transparent,
      ':hover': { default: null, '@media (hover: hover)': color.hover },
    },
    transitionProperty: 'background-color, color, opacity',
    transitionDuration: { default: 'var(--speed-slow)', [reduce]: '0s' },
  },
  selectable: { cursor: 'pointer' },
  button: { borderWidth: 0, cursor: 'pointer' },
  tinted: { backgroundColor: color.errorTint },
  struck: { textDecorationLine: 'line-through', textDecorationColor: color.errorFg },
  faded: { opacity: 0.55 },
  nowrap: { whiteSpace: 'nowrap' },
  flush: { padding: 0 },
  reveal: {
    display: 'grid',
    gridTemplateRows: '0fr',
    opacity: 0,
    transitionProperty: 'grid-template-rows, opacity',
    transitionDuration: { default: 'var(--speed-slow)', [reduce]: '0s' },
    transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
  },
  revealed: { gridTemplateRows: '1fr', opacity: 1 },
  clip: { overflow: 'hidden', minHeight: 0 },
  addedGrid: {
    display: 'grid',
    gridTemplateColumns: '34% 30% 36%',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: color.line,
  },
});
