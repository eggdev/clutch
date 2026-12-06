import { color, font } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/*
 * Web only: the plain controls the source's label demo draws beside a label. They are
 * bare elements, so the focus ring is the browser's, not the design system's.
 */
export const labelSample = stylex.create({
  input: {
    height: 36,
    width: 256,
    maxWidth: '100%',
    margin: 0,
    borderRadius: 'calc(var(--spacing) * 1.6)',
    borderStyle: 'solid',
    borderWidth: 1,
    borderColor: 'var(--press)',
    backgroundColor: 'transparent',
    paddingInline: 12,
    paddingBlock: 0,
    fontFamily: font.sans,
    fontSize: 14,
    lineHeight: '20px',
    color: color.fg,
    outlineColor: 'var(--focus-outline)',
  },
  checkbox: { margin: 0, outlineColor: 'var(--focus-outline)' },
});
