import * as AutoMergeChecks from '@tools/github/auto-merge-checks';
import * as Github from '@tools/github/github';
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
 * A one-line summary may come before the findings. With no findings, the
 * list is the line `No findings.` A marked comment in any other shape is
 * malformed, and no reader trusts it. Text is HTML-escaped, so a summary
 * cannot pass for a finding.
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
  /** The login that posted the comment. */
  author: string;
  head: string;
  findings: ReviewFinding[];
  /** Why the comment is malformed. A malformed review is never trusted. */
  malformed?: string;
};

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** The text without the HTML entities that the agent review writes, such as `&#44;` for a comma. */
const unescape = (text: string) =>
  text.replaceAll(/&(#\d+|[a-z]+);/gu, (whole: string, name: string) =>
    name.startsWith('#') ? String.fromCodePoint(Number(name.slice(1))) : (entities[name] ?? whole),
  );

const findingLine = /^- (blocking|owner|note) `([^`]+?)(?::(\d+))?`: ([^:]+?): (.+)$/u;

/** The findings of the lines after the head line, or why they are malformed. */
function findingsOf(lines: string[]): { findings: ReviewFinding[]; malformed?: string } {
  const rest = lines.map((line) => line.trim()).filter(Boolean);
  if (rest.at(-1) === 'No findings.') {
    const before = rest.slice(0, -1);
    return before.length <= 1 && !before[0]?.startsWith('- ')
      ? { findings: [] }
      : { findings: [], malformed: 'it says "No findings." after other lines' };
  }
  const listed = rest[0]?.startsWith('- ') ? rest : rest.slice(1);
  if (listed.length === 0) {
    return { findings: [], malformed: 'it has no findings list and no "No findings." line' };
  }
  const findings: ReviewFinding[] = [];
  for (const line of listed) {
    const match = findingLine.exec(line);
    if (!match) {
      return { findings: [], malformed: `this line is not a finding: ${line.slice(0, 120)}` };
    }
    const [, level = '', path = '', at, rule = '', message = ''] = match;
    findings.push({
      level: level as Level,
      path: unescape(path),
      line: at === undefined ? null : Number(at),
      rule: unescape(rule).trim(),
      message: unescape(message).trim(),
    });
  }
  return { findings };
}

/** The review in a comment body, or null when the body is not an agent review comment. */
export function parseReview(body: string, id = 0, url = '', author = ''): AgentReview | null {
  const lines = body.replaceAll('\r', '').trim().split('\n');
  const head = /^Head: ([0-9a-f]{40})$/u.exec(lines[2]?.trim() ?? '')?.[1];
  if (lines[0]?.trim() !== reviewHeading || lines[1]?.trim() !== reviewMarker) {
    return null;
  }
  if (!head) {
    return { id, url, author, head: '', findings: [], malformed: 'line 3 is not "Head: <sha>"' };
  }
  const { findings, malformed } = findingsOf(lines.slice(3));
  return { id, url, author, head, findings, ...(malformed === undefined ? {} : { malformed }) };
}

export type IssueComment = { id: number; url: string; body: string; login: string };

/** The comments on PR `number`, oldest first. */
export async function issueComments(
  run: Run,
  number: string,
  repo = '{owner}/{repo}',
): Promise<IssueComment[]> {
  const out = await Github.must(run, [
    'gh',
    'api',
    '--paginate',
    `repos/${repo}/issues/${number}/comments?per_page=100`,
    '--jq',
    '.[] | {id, url: .html_url, body, login: .user.login}',
  ]);
  return out
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as IssueComment);
}

/** The agent review comments among `comments` that `login` posted, in their order. */
export const reviewsIn = (comments: ReadonlyArray<IssueComment>, login: string) =>
  comments
    .filter((comment) => comment.login === login)
    .map((comment) => parseReview(comment.body, comment.id, comment.url, comment.login))
    .filter((review): review is AgentReview => review !== null);

/** Every agent review comment on PR `number` from the local CI login, oldest first. */
export async function agentReviews(run: Run, number: string, repo = '{owner}/{repo}') {
  return reviewsIn(await issueComments(run, number, repo), await AutoMergeChecks.ciLogin(run));
}

/** The latest review of `head`, or undefined. A review of an older head is not this head's. */
export const reviewOf = (reviews: ReadonlyArray<AgentReview>, head: string) =>
  reviews.findLast((review) => review.head === head);

/** The `agent-review` status that local CI posts: `<n> blocking findings; <comment URL>`. */
const statusLine = /^(\d+) blocking findings; (\S+)$/u;

/** The latest `agent-review` commit status from `login` on `head`, or undefined. */
async function latestStatus(run: Run, repo: string, head: string, login: string) {
  const out = await Github.must(run, [
    'gh',
    'api',
    '--paginate',
    `repos/${repo}/commits/${head}/statuses?per_page=100`,
    '--jq',
    '.[] | {id, context, state, description, creator: .creator.login}',
  ]);
  return out
    .split('\n')
    .filter(Boolean)
    .map(
      (line) =>
        JSON.parse(line) as {
          id: number;
          context: string;
          state: string;
          description: string | null;
          creator: string;
        },
    )
    .filter((item) => item.context === 'agent-review' && item.creator === login)
    .toSorted((a, b) => b.id - a.id)[0];
}

export type Trusted =
  | { review: AgentReview; problem?: undefined }
  | { review?: undefined; problem: string };

/**
 * The review of `head` that two records from the local CI login agree on, or
 * why there is none.
 *
 * 1. The latest marked comment for `head` comes from the local CI login, and
 *    it is well formed.
 * 2. The latest `agent-review` commit status from that login on `head` is
 *    finished, and names that comment's link and its blocking count.
 *
 * When the status is still pending, or ended in an error, the reason names
 * its state and description, such as `agent-review is error on 3b2d71a:
 * Agent review CLI failed; check host login`.
 *
 * Local CI posts both when its review runs to its end, so `pr merge` reads
 * the same answer on any machine. Local CI, the session and the owner share
 * one login, so a local actor can still forge both. This stops a confused
 * agent, such as one that pastes a review comment, not an attacker with the
 * owner's login. The owner accepted that risk on 2026-12-01.
 */
export async function trustedReview(
  run: Run,
  where: { repo: string; head: string; comments: ReadonlyArray<IssueComment> },
): Promise<Trusted> {
  const login = await AutoMergeChecks.ciLogin(run);
  const short = where.head.slice(0, 7);
  const review = reviewOf(reviewsIn(where.comments, login), where.head);
  if (review?.malformed) {
    return { problem: `its review comment is malformed: ${review.malformed}` };
  }
  const status = await latestStatus(run, where.repo, where.head, login);
  // A review that has not finished, such as one that waits, runs or failed to run, says why.
  const unfinished =
    status && !['success', 'failure'].includes(status.state)
      ? `agent-review is ${status.state} on ${short}${status.description ? `: ${status.description}` : ''}`
      : undefined;
  if (!review) {
    return { problem: unfinished ?? `no review of ${short} from ${login}` };
  }
  const stated = statusLine.exec(status?.description ?? '');
  const blocking = review.findings.filter((finding) => finding.level === 'blocking').length;
  if (!status || unfinished || !stated) {
    return { problem: unfinished ?? `no finished agent-review status from ${login} on ${short}` };
  }
  if (stated[2] !== review.url || Number(stated[1]) !== blocking) {
    return {
      problem: `the agent-review status says ${stated[1]} blocking at ${stated[2]}, not ${blocking} at ${review.url}`,
    };
  }
  return { review };
}
