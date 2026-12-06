import { formatHex8, parse } from 'culori';

/** A block's data color as the hex that Fabric reads: the CSS `oklch()` strings the web takes do not parse natively. */
export function nativeColor(css: string): string {
  const parsed = parse(css);
  return parsed === undefined ? css : formatHex8(parsed);
}
