import * as GithubAgentReview from '@tools/github/agent-review';
import type { AgentReview, Level } from '@tools/github/agent-review';
import * as AutoMergeChecks from '@tools/github/auto-merge-checks';
import * as Github from '@tools/github/github';
import type { Run } from '@tools/github/stack';

/**
 * Every agent review finding on a PR, across all its heads, and whether each
 * one has a disposition. Agent review lists each finding in one `## Agent
 * review` comment for each head, so a finding from an earlier head can drop
 * out without a fix. The author answers each finding in one PR comment that
 * starts with `## Review disposition`. See
 * .agents/skills/deliver/references/pull-requests.md#answer-each-finding.
 */

/** The first line of the comment that answers the findings. */
export const dispositionHeading = '## Review disposition';

/** The findings on one file at one level, from every review that raised them. */
export type Finding = {
  level: Level;
  path: string;
  /** Each head that raised it, oldest first. */
  heads: string[];
  /** Raised by the review of the current head. */
  current: boolean;
  /** The latest review's rule and message, cut to one sentence. */
  summary: string;
  /** The disposition line that answers it, or null. */
  disposition: string | null;
};

function firstSentence(text: string) {
  const flat = text.replaceAll(/\s+/gu, ' ').trim();
  const end = flat.search(/\.\s/u);
  return (end === -1 ? flat : flat.slice(0, end + 1)).slice(0, 200);
}

function matchingLine(disposition: string, finding: Omit<Finding, 'disposition'>) {
  return (
    disposition
      .split('\n')
      .map((line) => line.trim())
      .find(
        (line) =>
          line.includes(finding.path) && new RegExp(`\\b${finding.level}\\b`, 'iu').test(line),
      ) ?? null
  );
}

/**
 * The line of `disposition` that answers a finding: one that names its path
 * and its level. A `blocking` finding counts as
 * answered only by `fixed in <sha>`.
 */
function answer(disposition: string, finding: Omit<Finding, 'disposition'>) {
  const line = matchingLine(disposition, finding);
  // A blocking finding must not merge until it is fixed, so only a fix answers it.
  if (
    line &&
    finding.level === 'blocking' &&
    !/\bfixed in\b/iu.test(line.replaceAll(/\bnot fixed\b/giu, ''))
  ) {
    return null;
  }
  return line;
}

/** Groups the findings of every review by file and level, and matches each group to the disposition. */
export function findingsOf(
  reviews: ReadonlyArray<AgentReview>,
  head: string,
  disposition: string,
): Finding[] {
  const groups = new Map<string, Omit<Finding, 'disposition'>>();
  for (const review of reviews) {
    for (const finding of review.findings) {
      const key = `${finding.level} ${finding.path}`;
      const group = groups.get(key) ?? {
        level: finding.level,
        path: finding.path,
        heads: [],
        current: false,
        summary: '',
      };
      if (!group.heads.includes(review.head)) {
        group.heads.push(review.head);
      }
      group.current ||= review.head === head;
      group.summary = firstSentence(`${finding.rule}: ${finding.message}`);
      groups.set(key, group);
    }
  }
  const order: Record<Level, number> = { blocking: 0, owner: 1, note: 2 };
  return [...groups.values()]
    .map((group) => ({ ...group, disposition: answer(disposition, group) }))
    .toSorted((a, b) => order[a.level] - order[b.level] || a.path.localeCompare(b.path));
}

/** The text of the latest `## Review disposition` comment, or an empty string. */
export function latestDisposition(bodies: ReadonlyArray<string>) {
  return bodies.findLast((body) => body.trimStart().startsWith(dispositionHeading)) ?? '';
}

/** The findings of PR `number`, read with 2 calls: the head and the PR comments. */
export async function prFindings(run: Run, number: string) {
  const head = await Github.must(run, [
    'gh',
    'pr',
    'view',
    number,
    '--json',
    'headRefOid',
    '-q',
    '.headRefOid',
  ]);
  const comments = await GithubAgentReview.issueComments(run, number);
  const reviews = GithubAgentReview.reviewsIn(comments, await AutoMergeChecks.ciLogin(run));
  const broken = reviews.find((review) => review.malformed);
  if (broken) {
    // A malformed review may hide a finding, so no finding list is complete without it.
    throw new Error(
      `The agent review comment ${broken.url} is malformed: ${broken.malformed}. Run its review again: local-ci rerun <owner>/<repo>#${number} agent-review.`,
    );
  }
  return findingsOf(reviews, head, latestDisposition(comments.map((comment) => comment.body)));
}

/** The findings with no disposition. */
export const unanswered = (findings: ReadonlyArray<Finding>) =>
  findings.filter((finding) => finding.disposition === null);

/** The findings as a list, and a disposition template for the ones with none. */
export function renderFindings(findings: ReadonlyArray<Finding>) {
  if (findings.length === 0) {
    return 'Agent review left no finding on this PR.';
  }
  const lines = findings.map((finding) => {
    const where = finding.current
      ? 'on the head'
      : `only on ${finding.heads.map((sha) => sha.slice(0, 7)).join(', ')}`;
    let answered = finding.disposition ? `answered: ${finding.disposition}` : 'NO DISPOSITION';
    if (!finding.disposition && finding.level === 'blocking') {
      answered = 'NO FIX: a blocking finding is answered only by "fixed in <sha>"';
    }
    return `- ${finding.level} ${finding.path} (${where}): ${finding.summary}\n  ${answered}`;
  });
  const missing = unanswered(findings);
  const template =
    missing.length === 0
      ? []
      : [
          '',
          `${missing.length} finding(s) have no disposition. Fix each one, or say why not, in one PR comment:`,
          '',
          dispositionHeading,
          '',
          ...missing.map(
            (finding) =>
              `- ${finding.level} \`${finding.path}\`: ${finding.level === 'blocking' ? 'fixed in <sha>' : 'fixed in <sha> | not fixed: <reason> | waits for the owner: <what they decide>'}`,
          ),
        ];
  return [...lines, ...template].join('\n');
}
