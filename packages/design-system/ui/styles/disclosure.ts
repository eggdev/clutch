import { color, font, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const disclosure = stylex.create({
  item: { borderBottomWidth: 1, borderStyle: 'solid', borderBottomColor: color.line },
  header: { display: 'flex', flexDirection: 'row' },
  trigger: {
    outlineWidth: { default: null, ':focus-visible': 'calc(var(--spacing) * 0.75)' },
    outlineColor: { default: null, ':focus-visible': 'var(--focus-outline)' },
    outlineStyle: { default: null, ':focus-visible': 'auto' },
    display: 'flex',
    flexDirection: 'row',
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBlock: space[4],
    color: color.fg,
    fontFamily: font.sans,
    fontWeight: weight.medium,
    fontSize: space[4],
    lineHeight: space[6],
    textDecorationLine: { default: 'none', ':hover': { '@media (hover: hover)': 'underline' } },
  },
  body: {
    paddingBottom: space[4],
    color: color.fg,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
  },
  chevron: {
    flexShrink: 0,
    transitionProperty: { default: 'transform', '@media (prefers-reduced-motion: reduce)': 'none' },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'ease-out',
  },
  rotated: { transform: 'rotate(180deg)' },
  panel: {
    display: 'grid',
    gridTemplateRows: '0fr',
    opacity: 0,
    transitionProperty: {
      default: 'grid-template-rows, opacity',
      '@media (prefers-reduced-motion: reduce)': 'none',
    },
    transitionTimingFunction: 'ease-out',
    transitionDuration: 'var(--speed-quick)',
  },
  panelOpen: { gridTemplateRows: '1fr', opacity: 1 },
  concealed: { visibility: 'hidden' },
  clip: { overflow: 'hidden', minHeight: 0 },
});

/** @public */
export const disclosureNative = {
  trigger: { outlineColor: null, outlineWidth: null, outlineStyle: null },
  concealed: { visibility: null },
  chevron: { transitionProperty: null, transitionDuration: null, transitionTimingFunction: null },
  rotated: { transform: null },
  panel: {
    display: null,
    gridTemplateRows: null,
    transitionProperty: null,
    transitionTimingFunction: null,
    transitionDuration: null,
  },
  panelOpen: { gridTemplateRows: null },
} as const;
