import { parse } from 'yaml';

/**
 * The `sprig:` block of clutch.yaml. With Sprig on, agents land changes on
 * the default branch, and the promoter verifies them after the landing. See
 * docs/contributing/operations/sprig.md.
 */
export type Sprig = {
  /** The highest risk tier that may land: `low` or `medium`. */
  land: 'low' | 'medium';
  /** The branch on origin that the promoter moves to each verified commit. */
  verified: string;
};

const tiers = new Set(['low', 'medium']);

/**
 * The Sprig settings in the text of a clutch.yaml, or null when Sprig is off:
 * no file, no `sprig:` block, or `land: off`.
 */
export function sprigOf(text: string | null): Sprig | null {
  if (text === null) {
    return null;
  }
  const block = (parse(text) as { sprig?: { land?: unknown; verified?: unknown } } | null)?.sprig;
  const land = String(block?.land ?? 'off');
  if (!tiers.has(land)) {
    return null;
  }
  const verified =
    typeof block?.verified === 'string' && block.verified ? block.verified : 'verified';
  return { land: land as Sprig['land'], verified };
}
