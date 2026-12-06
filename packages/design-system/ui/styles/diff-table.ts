import {
  color,
  radius,
  shadow,
  size,
  space,
  text,
  weight,
} from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const diffTable = stylex.create({
  root: { width: '100%', maxWidth: 'calc(var(--spacing) * 95)' },
  card: {
    overflow: 'hidden',
    borderWidth: size.hairline,
    borderColor: color.line,
    borderRadius: radius.surface,
    backgroundColor: color.surface,
    boxShadow: shadow.card,
  },
  heading: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingInline: space[3],
    paddingBlock: space[2],
    borderBottomWidth: size.hairline,
    borderBottomColor: color.line,
  },
  title: { color: color.fg, fontSize: text.caption, fontWeight: weight.medium },
  headCell: {
    paddingInline: space[3],
    paddingBlock: space[2],
    color: color.fgMuted,
    fontSize: text.caption,
    fontWeight: weight.medium,
  },
  cell: {
    paddingInline: space[3],
    paddingBlock: space[2],
    color: color.fg,
    fontSize: text.caption,
    fontVariantNumeric: 'tabular-nums',
  },
  name: { fontWeight: weight.medium },
  supplier: { color: color.fgMuted },
  pill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: space[1],
    paddingInline: space[2],
    borderWidth: size.hairline,
    borderColor: color.line,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  addedPill: { backgroundColor: color.surface },
  pillLabel: { color: color.fg, fontSize: text.caption, fontWeight: weight.medium },
  dot: {
    width: 'calc(var(--spacing) * 1.5)',
    height: 'calc(var(--spacing) * 1.5)',
    borderRadius: radius.pill,
    backgroundColor: color.fgMuted,
  },
  dotClassic: { backgroundColor: color.accent },
  dotSeasonal: { backgroundColor: color.successFill },
  removed: { color: color.errorFg },
  removedRow: { backgroundColor: color.errorTint },
  addedRow: { backgroundColor: color.successTint },
  added: { color: color.successFg },
  selectedRow: { backgroundColor: color.press },
  filter: {
    paddingInline: space[2],
    paddingBlock: space[1],
    borderRadius: radius.pill,
    backgroundColor: color.transparent,
    color: color.fgMuted,
    fontSize: text.caption,
  },
  active: { color: color.fg, backgroundColor: color.press },
});

/** @public */
export const diffTableNative = {
  cell: { fontVariantNumeric: null },
} as const;
