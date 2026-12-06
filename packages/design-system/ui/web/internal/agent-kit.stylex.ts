import { color, radius, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const hover = { default: null, '@media (hover: hover)': color.fg } as const;

/** What only the web draws for the shared agent pieces: hover, the focus ring, motion. */
export const agentKitWeb = stylex.create({
  pill: {
    cursor: 'pointer',
    color: { default: color.fgMuted, ':hover': hover },
    boxShadow: { default: null, ':has(:focus-visible)': 'var(--shadow-ring)' },
    transitionProperty: 'background-color, color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  pillDisabled: { pointerEvents: 'none' },
  /** The card title tightens by 1% of its size, which no token states. */
  title: { letterSpacing: '-0.01em' },
  spin: { flexShrink: 0, animation: 'var(--animate-spin)' },
  /** The source's buttons: a semibold label on an 8px radius, at three heights. */
  btn: { borderRadius: radius.control, fontWeight: weight.semibold },
  btnInk: { color: color.fg },
  h6: { height: space[6] },
  h7: { height: space[7] },
  h8: { height: space[8] },
  h9: { height: space[9] },
  h10: { height: space[10] },
  square: { paddingInline: 0 },
  w6: { width: space[6] },
  w8: { width: space[8] },
  w10: { width: space[10] },
  px2: { paddingInline: space[2] },
  px3: { paddingInline: space[3] },
  px35: { paddingInline: 'calc(var(--spacing) * 3.5)' },
  px4: { paddingInline: space[4] },
  gap15: { gap: 'calc(var(--spacing) * 1.5)' },
  stop8: { width: space[2], height: space[2] },
  stop10: { width: 'calc(var(--spacing) * 2.5)', height: 'calc(var(--spacing) * 2.5)' },
  stop12: { width: space[3], height: space[3] },
  stop: {
    display: 'inline-block',
    flexShrink: 0,
    borderRadius: 'calc(var(--spacing) * 0.5)',
    backgroundColor: 'currentColor',
  },
  pulse: { animation: 'var(--animate-skeleton)' },
  /** The blinking bar after streamed text. */
  caret: {
    display: 'inline-block',
    width: 1,
    height: '1.05em',
    marginLeft: 'calc(var(--spacing) * 0.5)',
    transform: 'translateY(0.2em)',
    animation: 'var(--animate-skeleton)',
    backgroundColor: color.accent,
  },
  noShrink: { flexShrink: 0 },
  tabular: { fontVariantNumeric: 'tabular-nums' },
  truncate: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  srOnly: {
    position: 'absolute',
    width: 1,
    height: 1,
    padding: 0,
    margin: -1,
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
    borderWidth: 0,
  },
});
