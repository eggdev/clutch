import { ciLogin } from '@tools/github/auto-merge-checks';
import { must } from '@tools/github/github';
import { logOf, logRoot } from '@tools/github/local-ci';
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
  findings: Array<ReviewFinding>;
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
function findingsOf(lines: Array<string>): { findings: Array<ReviewFinding>; malformed?: string } {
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
  const findings: Array<ReviewFinding> = [];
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
): Promise<Array<IssueComment>> {
  const out = await must(run, [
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
  return reviewsIn(await issueComments(run, number, repo), await ciLogin(run));
}

/** The latest review of `head`, or undefined. A review of an older head is not this head's. */
export const reviewOf = (reviews: ReadonlyArray<AgentReview>, head: string) =>
  reviews.findLast((review) => review.head === head);

/** The `agent-review` status that local CI posts: `<n> blocking findings; <comment URL>`. */
const statusLine = /^(\d+) blocking findings; (\S+)$/u;

/** The line that local CI's agent review writes to its log when the review ran to its end. */
const completed = 'Agent review CLI completed';

export type Trusted =
  | { review: AgentReview; problem?: undefined }
  | { review?: undefined; problem: string };

/**
 * The review of `head` that three records agree on, or why there is none.
 *
 * 1. The latest marked comment for `head` comes from the local CI login, and
 *    it is well formed.
 * 2. The latest `agent-review` commit status from that login on `head` names
 *    that comment's link and its blocking count.
 * 3. Local CI's own log of that review, on this machine, says the review ran
 *    to its end.
 *
 * Local CI, the session and the owner share one login, and the log is the
 * owner's own file, so a local actor can still forge all three. This stops a
 * confused agent, such as one that pastes a review comment, not an attacker
 * on the owner's machine. The owner accepted that risk on 2026-12-01.
 */
export async function trustedReview(
  run: Run,
  where: { repo: string; head: string; comments: ReadonlyArray<IssueComment>; root?: string },
): Promise<Trusted> {
  const login = await ciLogin(run);
  const review = reviewOf(reviewsIn(where.comments, login), where.head);
  if (!review) {
    return { problem: `no review of ${where.head.slice(0, 7)} from ${login}` };
  }
  if (review.malformed) {
    return { problem: `its review comment is malformed: ${review.malformed}` };
  }
  const out = await must(run, [
    'gh',
    'api',
    '--paginate',
    `repos/${where.repo}/commits/${where.head}/statuses?per_page=100`,
    '--jq',
    '.[] | {id, context, state, description, creator: .creator.login}',
  ]);
  const status = out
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
  const stated = statusLine.exec(status?.description ?? '');
  const blocking = review.findings.filter((finding) => finding.level === 'blocking').length;
  if (!status || !['success', 'failure'].includes(status.state) || !stated) {
    return {
      problem: `no finished agent-review status from ${login} on ${where.head.slice(0, 7)}`,
    };
  }
  if (stated[2] !== review.url || Number(stated[1]) !== blocking) {
    return {
      problem: `the agent-review status says ${stated[1]} blocking at ${stated[2]}, not ${blocking} at ${review.url}`,
    };
  }
  const log = Bun.file(logOf(where.root ?? logRoot(), where.repo, where.head, 'agent-review'));
  const text = (await log.exists()) ? await log.text() : '';
  if (!text.includes(completed)) {
    return {
      problem: `local CI on this machine has no finished review of ${where.head.slice(0, 7)}`,
    };
  }
  return { review };
}
