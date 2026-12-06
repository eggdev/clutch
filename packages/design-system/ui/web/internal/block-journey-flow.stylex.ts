import { color, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const blockJourneyFlowWeb = stylex.create({
  kpis: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    borderWidth: 0,
    borderBottomWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  kpiCell: {
    paddingInline: space[5],
    paddingBlock: space[4],
  },
  kpiRule: {
    borderWidth: 0,
    borderInlineEndWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  kpiLabel: {
    margin: 0,
    fontSize: text.label,
    lineHeight: space[5],
    color: color.fgMuted,
  },
  kpiValue: {
    margin: 0,
    fontSize: '1.75rem',
    fontWeight: weight.semibold,
    lineHeight: space[9],
    color: color.fg,
  },
  caption: {
    margin: 0,
    paddingInline: space[5],
    paddingTop: space[5],
    fontSize: text.label,
    lineHeight: space[5],
    color: color.fgMuted,
  },
  diagram: {
    position: 'relative',
    marginInline: space[5],
    marginBottom: space[9],
    marginTop: '53px',
    height: '327px',
  },
  plot: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '6rem',
    right: '6.9rem',
  },
  svg: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    overflow: 'visible',
  },
  listbox: {
    position: 'absolute',
    inset: '-0.5rem',
    borderRadius: '6px',
    outline: 'none',
    pointerEvents: 'none',
  },
  nodesWrap: {
    position: 'absolute',
    inset: space[2],
  },
  nodeOption: {
    position: 'absolute',
    pointerEvents: 'auto',
    cursor: 'pointer',
  },
  nodeFocused: {
    outlineWidth: '2px',
    outlineStyle: 'solid',
    outlineOffset: '2px',
    outlineColor: color.fg,
  },
  labelsWrap: {
    position: 'absolute',
    inset: 0,
    pointerEvents: 'none',
  },
  labelBox: {
    position: 'absolute',
    pointerEvents: 'auto',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    fontSize: text.caption,
    lineHeight: space[4],
  },
  textRight: {
    textAlign: 'right',
  },
  textLeft: {
    textAlign: 'left',
  },
  labelName: {
    display: 'block',
    color: color.fg,
  },
  valueLine: {
    display: 'block',
  },
  valueCount: {
    color: color.fg,
  },
  valuePct: {
    marginInlineStart: space[1],
    color: color.fgMuted,
  },
});
