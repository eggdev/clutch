import { color, font, radius, size, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const pagination = stylex.create({
  root: { display: 'flex', width: '100%', justifyContent: 'center' },
  content: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
    listStyle: 'none',
    margin: 0,
    padding: 0,
  },
  item: { display: 'flex', flexDirection: 'row', alignItems: 'center' },
  link: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[1],
    minWidth: space[9],
    height: space[9],
    paddingInline: space[2],
    borderRadius: radius.control,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    fontWeight: weight.medium,
    color: { default: color.fgMuted, ':hover': color.fg },
    backgroundColor: { default: 'transparent', ':hover': color.press },
    textDecorationLine: 'none',
    outlineStyle: 'solid',
    outlineColor: { default: 'transparent', ':focus-visible': color.focus },
    outlineWidth: size.hairline,
    transitionProperty: 'background-color,color',
    transitionDuration: 'var(--speed-quick)',
  },
  sizeSm: { minWidth: space[8], height: space[8], fontSize: space[3], lineHeight: space[4] },
  sizeLg: { minWidth: space[10], height: space[10], paddingInline: space[3] },
  sizeIcon: { width: space[9], minWidth: space[9], paddingInline: 0 },
  sizeIconSmall: {
    width: space[8],
    minWidth: space[8],
    height: space[8],
    paddingInline: 0,
    fontSize: space[3],
    lineHeight: space[4],
  },
  active: {
    backgroundColor: { default: color.accent, ':hover': color.accent },
    color: { default: color.onAccent, ':hover': color.onAccent },
  },
  disabled: { opacity: 0.4, cursor: 'not-allowed', pointerEvents: 'none' },
  previousNext: { paddingInline: 'calc(var(--spacing) * 2.5)' },
  ellipsis: {
    display: 'flex',
    width: space[9],
    height: space[9],
    alignItems: 'center',
    justifyContent: 'center',
    color: color.fgMuted,
  },
});

/** @public */
export const paginationNative = {
  content: { listStyle: null },
  disabled: { pointerEvents: null },
} as const;
