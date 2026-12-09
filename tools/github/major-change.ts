import type { ChangedFile } from '@tools/github/bot-rule';
import { gh } from '@tools/github/github';
import type { Run } from '@tools/github/stack';
import { bumpOf } from '@tools/release/changeset';

/** Whether a changeset's patch adds a line that names a major bump, such as `'clutch': major`. */
const addsMajor = (patch = '') =>
  patch
    .split('\n')
    .some((line) => line.startsWith('+') && !line.startsWith('+++') && /:\s*major\b/u.test(line));

/**
 * The reasons that the changesets in `changed` make a change major: one for
 * each changeset whose patch names a major bump. `majorChange` and a Sprig
 * landing (tools/github/land.ts) read the same rule.
 */
export function majorChangesets(changed: ReadonlyArray<ChangedFile>) {
  const reasons: Array<string> = [];
  for (const file of changed) {
    if (
      file.filename.startsWith('.changeset/') &&
      file.filename.endsWith('.md') &&
      addsMajor(file.patch)
    ) {
      reasons.push(`the changeset ${file.filename} names a major bump`);
    }
  }
  return reasons;
}

/**
 * Why pull request `pr` is a major change, or nothing. It is one when its title
 * has `!` before the colon, or when a changeset in its `changed` files names a
 * major bump. Each such changeset gives one reason. The owner signs off a major
 * change, so the merge judge holds it for his approval of the head, whatever its
 * risk tier. See `blockers` in `tools/github/auto-merge-rules.ts`.
 */
export async function majorChange(
  run: Run,
  repo: string,
  pr: string,
  changed: Array<ChangedFile>,
): Promise<Array<string>> {
  const title = await gh(run, 'api', `repos/${repo}/pulls/${pr}`, '--jq', '.title');
  return [
    ...(bumpOf(title) === 'major' ? ['its title has "!" before the colon'] : []),
    ...majorChangesets(changed),
  ];
}
