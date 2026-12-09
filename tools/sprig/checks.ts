import { gh } from '@tools/github/github';
import type { Run as Runner } from '@tools/github/stack';

/**
 * The checks of the commits that the promoter judges. GitHub Actions reports
 * a check run for each check of a push to main, and local CI posts a commit
 * status, with the owner's `gh` login, for each rerun and bisect step that the
 * promoter asks for. A check run of the GitHub Actions app and a status of that
 * login count, and for one check the newer of the two, as in
 * tools/github/auto-merge-checks.ts.
 *
 * The promoter reads every commit of its range in one GraphQL query, so a
 * tick every 30 seconds stays far under the API's rate limit. GraphQL gives
 * the latest status of each context and the latest check run of each name.
 * A status from another login, or a check run of another app, never turns a
 * commit green or red, so at worst the promoter waits.
 */

/** The state of one required check on one commit. */
type CheckState = 'success' | 'failure' | 'pending' | 'missing';

/** One required check: its state, and when local CI posted it. */
export type Check = { state: CheckState; at: string };

/** The required checks of one commit, by name. */
export type Checks = Record<string, Check>;

/** A commit is green when each required check passed, and red when one failed. */
export type Verdict = 'green' | 'red' | 'pending';

type Context = {
  __typename?: 'StatusContext';
  context: string;
  state: string;
  description?: string | null;
  createdAt: string;
  creator: { login: string } | null;
};

type Run = {
  __typename: 'CheckRun';
  name: string;
  status: string;
  conclusion: string | null;
  startedAt: string | null;
  completedAt: string | null;
  checkSuite: { app: { slug: string } | null } | null;
};

/** The app whose check runs count. */
const actionsApp = 'github-actions';

/**
 * The state of a check run. A failed run is red. A cancelled or stale run is
 * no verdict, as a local CI `error` is, and a run that has not ended is pending.
 */
function runState(check: Run): CheckState {
  if (check.status !== 'COMPLETED') {
    return 'pending';
  }
  const conclusion = check.conclusion ?? '';
  if (['SUCCESS', 'NEUTRAL', 'SKIPPED'].includes(conclusion)) {
    return 'success';
  }
  return ['CANCELLED', 'STALE'].includes(conclusion) ? 'pending' : 'failure';
}

/**
 * The state of a status. Only a `failure` is red: the job ran and failed. An
 * `error` is no verdict. Local CI posts it for a cancelled run and for a
 * fault of its own, such as Docker down or a secret it cannot read, and a
 * fault must never revert an innocent landing. The commit stays pending, and
 * `sprig status` shows the error.
 */
function stateOf(context: Context): CheckState {
  const state = context.state.toLowerCase();
  if (state === 'success') {
    return 'success';
  }
  if (state === 'failure') {
    return 'failure';
  }
  return 'pending';
}

/** The query that reads the statuses and check runs of `shas`, one alias for each commit. */
function query(repo: string, shas: Array<string>) {
  const [owner, name] = repo.split('/');
  const fields =
    '__typename ... on StatusContext { context state createdAt creator { login } } ... on CheckRun { name status conclusion startedAt completedAt checkSuite { app { slug } } }';
  const commits = shas.map(
    (sha, index) =>
      `c${index}: object(oid: "${sha}") { ... on Commit { statusCheckRollup { contexts(first: 100) { nodes { ${fields} } } } } }`,
  );
  return `query { repository(owner: "${owner}", name: "${name}") { ${commits.join(' ')} } }`;
}

/**
 * One check of a commit: the latest status of its context when `login` posted
 * it, or the latest check run of the GitHub Actions app, whichever is newer.
 */
function checkOf(nodes: Array<Context | Run>, name: string, login: string): Check {
  const status = nodes.findLast(
    (node): node is Context =>
      node.__typename !== 'CheckRun' && 'context' in node && node.context === name,
  );
  const run = nodes.findLast(
    (node): node is Run =>
      node.__typename === 'CheckRun' &&
      node.name === name &&
      node.checkSuite?.app?.slug === actionsApp,
  );
  const trusted: Array<Check> = [
    ...(status && status.creator?.login === login
      ? [{ state: stateOf(status), at: status.createdAt }]
      : []),
    ...(run ? [{ state: runState(run), at: run.completedAt ?? run.startedAt ?? '' }] : []),
  ];
  return (
    trusted.toSorted((a, b) => a.at.localeCompare(b.at)).at(-1) ?? { state: 'missing', at: '' }
  );
}

/** At most this many commits go in one query. */
const batch = 50;

/**
 * The required checks `names` of each commit in `shas`, counting only the
 * statuses that `login` posted.
 */
export async function readChecks(
  run: Runner,
  repo: string,
  shas: Array<string>,
  names: Array<string>,
  login: string,
) {
  const found = new Map<string, Checks>();
  for (let start = 0; start < shas.length; start += batch) {
    const part = shas.slice(start, start + batch);
    const out = await gh(run, 'api', 'graphql', '-f', `query=${query(repo, part)}`);
    const { data } = JSON.parse(out) as {
      data: {
        repository: Record<
          string,
          { statusCheckRollup: { contexts: { nodes: Array<Context | Run> } } | null } | null
        >;
      };
    };
    const { repository } = data;
    for (const [index, sha] of part.entries()) {
      const nodes = repository[`c${index}`]?.statusCheckRollup?.contexts.nodes ?? [];
      found.set(sha, Object.fromEntries(names.map((name) => [name, checkOf(nodes, name, login)])));
    }
  }
  return found;
}

/** The verdict of a commit's required checks. A commit with no required checks is pending. */
export function verdictOf(checks: Checks): Verdict {
  const states = Object.values(checks).map((check) => check.state);
  if (states.includes('failure')) {
    return 'red';
  }
  return states.length > 0 && states.every((state) => state === 'success') ? 'green' : 'pending';
}

/** The failed checks of a commit, with when each failed. */
export function failedChecks(checks: Checks) {
  return Object.entries(checks)
    .filter(([, check]) => check.state === 'failure')
    .map(([name, check]) => ({ name, at: check.at }));
}

/**
 * The verdict of checks `jobs` posted after `since`: red when one failed,
 * green when all passed, and otherwise pending.
 */
export function verdictSince(checks: Checks, jobs: Array<string>, since: string): Verdict {
  const fresh = jobs.map((job) => checks[job]).filter((check) => check && check.at > since);
  if (fresh.some((check) => check?.state === 'failure')) {
    return 'red';
  }
  return fresh.length === jobs.length && fresh.every((check) => check?.state === 'success')
    ? 'green'
    : 'pending';
}
