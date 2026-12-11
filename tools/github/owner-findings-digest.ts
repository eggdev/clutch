/**
 * The owner findings of agent review on the pull requests that merged in the
 * last days. An owner finding holds no pull request, so the owner reads these
 * after the merge.
 *
 *   bun tools/github/owner-findings-digest.ts --repo <owner/name> [--days 7]
 *
 * It reads GitHub with the `gh` CLI, which takes its token from GH_TOKEN. See
 * docs/contributing/capabilities/factory-observability.md#weekly-digest.
 */
import { parseArgs } from 'node:util';

import * as GithubAgentReview from '@tools/github/agent-review';
import type { AgentReview } from '@tools/github/agent-review';
import * as GithubCommand from '@tools/github/command';
import * as Github from '@tools/github/github';
import type { Run } from '@tools/github/stack';

export type Pull = {
  readonly number: number;
  readonly title: string;
  readonly url: string;
  readonly headRefOid: string;
  readonly mergedAt: string;
};

type Finding = {
  readonly path: string;
  readonly line: number | null;
  readonly text: string;
  readonly url: string;
};

export type Merged = {
  readonly pull: Pull;
  readonly findings: ReadonlyArray<Finding>;
};

/** The most rows the section shows. The rest are counted. */
export const maxRows = 40;

/** The longest finding text a row shows. */
const maxText = 200;

/** The most merged pull requests one run reads. */
const maxPulls = 200;

/**
 * The owner findings of the head of `pull`: the `owner` lines of the latest
 * agent review of that head. A review of an older head does not count.
 */
export function findingsOf(pull: Pull, reviews: ReadonlyArray<AgentReview>): Finding[] {
  const review = GithubAgentReview.reviewOf(
    reviews.filter((item) => !item.malformed),
    pull.headRefOid,
  );
  return (review?.findings ?? [])
    .filter((finding) => finding.level === 'owner')
    .map((finding) => ({
      path: finding.path,
      line: finding.line,
      text: `${finding.rule}: ${finding.message}`,
      url: review?.url ?? pull.url,
    }));
}

/**
 * A finding text as a table cell. The cell is the text of one link, so a link
 * inside the finding keeps only its words, and a bracket that is left is
 * escaped. Then the text is cut, with `|` escaped.
 */
const cell = (text: string) =>
  text
    .trim()
    .replaceAll(/\[([^\]]*)\]\([^)]*\)/gu, '$1')
    .slice(0, maxText)
    .replaceAll(/[[\]|]/gu, (mark) => `\\${mark}`);

/** The Markdown section of the owner findings, newest merged pull request first. */
export function renderSection(merged: ReadonlyArray<Merged>, days: number): string {
  const title = '### Owner findings';
  const withFindings = merged
    .filter((entry) => entry.findings.length > 0)
    .toSorted((a, b) => b.pull.mergedAt.localeCompare(a.pull.mergedAt));
  const total = withFindings.reduce((sum, entry) => sum + entry.findings.length, 0);
  if (total === 0) {
    return `${title}\n\nNo owner finding on a pull request that merged in the last ${days} days.`;
  }
  const rows = withFindings.flatMap((entry) =>
    entry.findings.map((finding) => {
      const pr = `[#${entry.pull.number}](${entry.pull.url}) ${entry.pull.title.replaceAll('|', '\\|')}`;
      const file = finding.line === null ? finding.path : `${finding.path}:${finding.line}`;
      return `| ${pr} | \`${file}\` | [${cell(finding.text)}](${finding.url}) |`;
    }),
  );
  const shown = rows.slice(0, maxRows);
  const more = total > maxRows ? `\n${total - maxRows} more finding(s) not shown.` : '';
  return [
    title,
    '',
    `${total} owner finding(s) of agent review, on ${withFindings.length} pull request(s) that merged in the last ${days} days. No finding held its pull request.`,
    '',
    '| Pull request | File | Finding |',
    '| --- | --- | --- |',
    ...shown,
    more,
  ]
    .join('\n')
    .trimEnd();
}

/**
 * The owner findings of each pull request that merged in the last `days` days,
 * counted from `now` in UTC.
 */
export async function readOwnerFindings(
  run: Run,
  repo: string,
  days: number,
  now: Date,
): Promise<Merged[]> {
  const since = new Date(now.getTime() - days * 86_400_000).toISOString().slice(0, 10);
  const pulls = JSON.parse(
    await Github.must(run, [
      'gh',
      'pr',
      'list',
      '--repo',
      repo,
      '--state',
      'merged',
      '--search',
      `merged:>=${since}`,
      '--limit',
      String(maxPulls),
      '--json',
      'number,title,url,headRefOid,mergedAt',
    ]),
  ) as Pull[];
  // One pull request at a time: a week can hold 200, and GitHub limits calls that run together.
  const merged: Merged[] = [];
  for (const pull of pulls) {
    merged.push({
      pull,
      findings: findingsOf(
        pull,
        await GithubAgentReview.agentReviews(run, String(pull.number), repo),
      ),
    });
  }
  return merged;
}

if (import.meta.main) {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: { repo: { type: 'string' }, days: { type: 'string' } },
  });
  if (!values.repo) {
    console.error(
      'Usage: bun tools/github/owner-findings-digest.ts --repo <owner/name> [--days 7]',
    );
    process.exit(2);
  }
  const days = Number(values.days ?? 7);
  if (!Number.isInteger(days) || days < 1) {
    console.error('--days must be a whole number of at least 1.');
    process.exit(2);
  }
  try {
    const merged = await readOwnerFindings(GithubCommand.retrying, values.repo, days, new Date());
    console.log(renderSection(merged, days));
    // The search gives the newest first, so a full page means that older ones are missing.
    if (merged.length >= maxPulls) {
      console.log(`\nOnly the ${maxPulls} newest merged pull requests were read.`);
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
