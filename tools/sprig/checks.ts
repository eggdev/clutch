import { gh } from '@tools/github/github';
import type { Run } from '@tools/github/stack';

/**
 * The required checks of the commits that the promoter judges. Local CI
 * (apps/local-ci) posts one commit status for each check, with the owner's
 * `gh` login, and only those statuses count, as in
 * tools/github/auto-merge-checks.ts.
 *
 * The promoter reads every commit of its range in one GraphQL query, so a
 * tick every 30 seconds stays far under the API's rate limit. GraphQL gives
 * the latest status of each context. When another login posted that latest
 * status, the check counts as `missing`: a status from another login never
 * turns a commit green or red, so at worst the promoter waits.
 */

/** The state of one required check on one commit. */
export type CheckState = 'success' | 'failure' | 'pending' | 'missing';

/** One required check: its state, and when local CI posted it. */
export type Check = { state: CheckState; at: string };

/** The required checks of one commit, by name. */
export type Checks = Record<string, Check>;

/** A commit is green when each required check passed, and red when one failed. */
export type Verdict = 'green' | 'red' | 'pending';

type Context = {
  context: string;
  state: string;
  description: string | null;
  createdAt: string;
  creator: { login: string } | null;
};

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

/** The query that reads the statuses of `shas`, one alias for each commit. */
function query(repo: string, shas: Array<string>) {
  const [owner, name] = repo.split('/');
  const commits = shas.map(
    (sha, index) =>
      `c${index}: object(oid: "${sha}") { ... on Commit { status { contexts { context state description createdAt creator { login } } } } }`,
  );
  return `query { repository(owner: "${owner}", name: "${name}") { ${commits.join(' ')} } }`;
}

/** At most this many commits go in one query. */
const batch = 50;

/**
 * The required checks `names` of each commit in `shas`, counting only the
 * statuses that `login` posted.
 */
export async function readChecks(
  run: Run,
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
      data: { repository: Record<string, { status: { contexts: Array<Context> } | null } | null> };
    };
    const { repository } = data;
    for (const [index, sha] of part.entries()) {
      const contexts = repository[`c${index}`]?.status?.contexts ?? [];
      const latest = new Map(contexts.map((context) => [context.context, context]));
      found.set(
        sha,
        Object.fromEntries(
          names.map((name): [string, Check] => {
            const context = latest.get(name);
            if (!context || context.creator?.login !== login) {
              return [name, { state: 'missing', at: '' }];
            }
            return [name, { state: stateOf(context), at: context.createdAt }];
          }),
        ),
      );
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
