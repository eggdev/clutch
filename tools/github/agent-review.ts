import { must } from '@tools/github/github';
import type { Run } from '@tools/github/stack';

/**
 * The `## Agent review` comment that the local agent review posts on a PR. It
 * posts with the owner's `gh` login, so the login cannot tell it from a
 * person's comment: the marker line on line 2 selects it. The comment holds
 * every finding; there are no inline review comments. See
 * docs/contributing/agent-review.md.
 *
 *     ## Agent review
 *     <!-- clutch-agent-review -->
 *     Head: <40-character SHA>
 *     - <blocking|owner|note> `<path>:<line>`: <rule>: <message>
 *
 * With no findings, the body after the head line is `No findings.`
 */

const reviewHeading = '## Agent review';
const reviewMarker = '<!-- clutch-agent-review -->';

export type Level = 'blocking' | 'owner' | 'note';

type ReviewFinding = {
  level: Level;
  path: string;
  line: number | null;
  rule: string;
  /** For an `owner` finding it starts with `hard core: ` or `weaker check: `. */
  message: string;
};

export type AgentReview = {
  /** The comment's id. */
  id: number;
  url: string;
  head: string;
  findings: Array<ReviewFinding>;
};

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** The text without the HTML entities that the agent review writes, such as `&#44;` for a comma. */
const unescape = (text: string) =>
  text.replaceAll(/&(#\d+|[a-z]+);/gu, (whole: string, name: string) =>
    name.startsWith('#') ? String.fromCodePoint(Number(name.slice(1))) : (entities[name] ?? whole),
  );

const findingLine = /^- (blocking|owner|note) `([^`]+?)(?::(\d+))?`: ([^:]+?): (.+)$/u;

/** The review in a comment body, or null when the body is not an agent review comment. */
export function parseReview(body: string, id = 0, url = ''): AgentReview | null {
  const lines = unescape(body).replaceAll('\r', '').trim().split('\n');
  const head = /^Head: ([0-9a-f]{40})$/u.exec(lines[2]?.trim() ?? '')?.[1];
  if (lines[0]?.trim() !== reviewHeading || lines[1]?.trim() !== reviewMarker || !head) {
    return null;
  }
  const findings: Array<ReviewFinding> = [];
  for (const line of lines.slice(3)) {
    const match = findingLine.exec(line.trim());
    if (match) {
      const [, level = '', path = '', at, rule = '', message = ''] = match;
      findings.push({
        level: level as Level,
        path,
        line: at === undefined ? null : Number(at),
        rule: rule.trim(),
        message: message.trim(),
      });
    }
  }
  return { id, url, head, findings };
}

export type IssueComment = { id: number; url: string; body: string };

/** The comments on PR `number`, oldest first. */
export async function issueComments(
  run: Run,
  number: string,
  repo = '{owner}/{repo}',
): Promise<Array<IssueComment>> {
  const out = await must(run, [
    'gh',
    'api',
    '--paginate',
    `repos/${repo}/issues/${number}/comments?per_page=100`,
    '--jq',
    '.[] | {id, url: .html_url, body}',
  ]);
  return out
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as IssueComment);
}

/** The agent review comments among `comments`, in their order. */
export const reviewsIn = (comments: ReadonlyArray<IssueComment>) =>
  comments
    .map((comment) => parseReview(comment.body, comment.id, comment.url))
    .filter((review): review is AgentReview => review !== null);

/** Every agent review comment on PR `number`, oldest first. */
export async function agentReviews(run: Run, number: string, repo = '{owner}/{repo}') {
  return reviewsIn(await issueComments(run, number, repo));
}

/** The latest review of `head`, or undefined. A review of an older head is not this head's. */
export const reviewOf = (reviews: ReadonlyArray<AgentReview>, head: string) =>
  reviews.findLast((review) => review.head === head);
