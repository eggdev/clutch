import { color, font, radius, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const text11 = 'calc(var(--spacing) * 2.75)';
const text13 = 'calc(var(--spacing) * 3.25)';
const text10 = 'calc(var(--spacing) * 2.5)';

export const blockIssueTrackerWeb = stylex.create({
  table: {
    fontSize: text.label,
  },
  row: {
    borderWidth: 0,
    backgroundColor: {
      default: 'transparent',
      ':hover': 'transparent',
    },
  },
  keyCell: {
    width: '4.5rem',
    whiteSpace: 'nowrap',
    paddingBlock: '8.5px',
    paddingInlineStart: '6px',
    paddingInlineEnd: 0,
  },
  keyWrap: {
    display: 'flex',
    alignItems: 'center',
    gap: space[3],
  },
  dot: {
    width: space[2],
    height: space[2],
    flexShrink: 0,
    borderRadius: radius.pill,
  },
  dotMuted: {
    backgroundColor: color.fgMuted,
    opacity: 0.6,
  },
  keyText: {
    fontFamily: font.mono,
    fontSize: text11,
    color: color.fgMuted,
  },
  titleCell: {
    paddingBlock: '8.5px',
    paddingInlineStart: space[3],
    paddingInlineEnd: space[2],
  },
  title: {
    fontSize: text13,
    color: color.fg,
  },
  titleDone: {
    color: color.fgMuted,
    textDecorationLine: 'line-through',
  },
  statusCell: {
    width: '6rem',
    whiteSpace: 'nowrap',
    paddingBlock: '8.5px',
    paddingInlineEnd: space[2],
    textAlign: 'right',
    fontSize: text11,
    color: color.fgMuted,
  },
  avatarCell: {
    width: space[8],
    paddingBlock: '8.5px',
    paddingInlineStart: space[2],
    paddingInlineEnd: '6px',
  },
  avatarRoot: {
    width: '18px',
    height: '18px',
  },
  avatarFallback: {
    backgroundColor: color.accent,
    fontSize: text10,
    fontWeight: weight.semibold,
    color: color.onAccent,
  },
});
