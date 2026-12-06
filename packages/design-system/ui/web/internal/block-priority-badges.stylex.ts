import { color, font, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const blockPriorityBadgesWeb = stylex.create({
  list: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
    listStyleType: 'none',
    margin: 0,
    padding: 0,
  },
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '22px',
    borderRadius: '6px',
    borderWidth: '1px',
    borderStyle: 'solid',
    paddingInline: '10px',
    fontFamily: font.sans,
    fontSize: '11px',
    lineHeight: '16px',
    fontWeight: weight.normal,
    whiteSpace: 'nowrap',
  },
  urgent: {
    borderColor: 'rgba(239, 68, 68, 0.4)',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    color: '#f87171',
  },
  high: {
    borderColor: 'rgba(249, 115, 22, 0.4)',
    backgroundColor: 'rgba(249, 115, 22, 0.1)',
    color: '#fb923c',
  },
  medium: {
    borderColor: 'rgba(234, 179, 8, 0.4)',
    backgroundColor: 'rgba(234, 179, 8, 0.1)',
    color: '#facc15',
  },
  low: {
    borderColor: color.line,
    backgroundColor: color.surfaceRaised,
    color: color.fgMuted,
  },
});
