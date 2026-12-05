import { color, font, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const sidebar = stylex.create({
  groupLabel: {
    marginBottom: space[1],
    paddingInline: 'calc(var(--spacing) * 2.5)',
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3)',
    lineHeight: 'calc(var(--spacing) * 4)',
    fontWeight: weight.medium,
    letterSpacing: 'var(--tracking-sidebar-label)',
    textTransform: 'uppercase',
    color: color.groupLabel,
  },
});
