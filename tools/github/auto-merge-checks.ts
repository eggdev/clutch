import { gh } from '@tools/github/github';
import type { Run } from '@tools/github/stack';

/**
 * The checks of a commit, as the merge gate reads them. The one-way-door tier
 * lists this file with auto-merge.ts, since a check read here decides a merge.
 * It is split out so that auto-merge.ts stays within its line budget.
 *
 * Local CI (apps/local-ci) runs every check on the owner's machine and posts
 * one commit status for each, with its `gh` login. The gate trusts only the
 * statuses that this login created. That is weaker proof than a check run of
 * the GitHub Actions app: any token of that login can post a status, so the
 * proof is only as strong as the owner's own credentials.
 */

/**
 * The login whose commit statuses count: `CLUTCH_CI_LOGIN`, else the `gh`
 * user. Local CI posts with the owner's `gh` login, so the default fits a
 * session on the same machine.
 */
export async function ciLogin(run: Run, env: Record<string, string | undefined> = process.env) {
  const configured = env['CLUTCH_CI_LOGIN']?.trim();
  return configured || (await gh(run, 'api', 'user', '--jq', '.login'));
}

type Status = { id: number; context: string; state: string; creator: string | null };

/** The conclusion of a commit status, in the words of a check run. */
const conclusionOf: Record<string, string> = {
  success: 'success',
  failure: 'failure',
  error: 'error',
  pending: 'pending',
};

/**
 * The conclusion of the latest status of each check in `names` on commit
 * `sha`, counting only statuses that `login` created. A check with no such
 * status is `missing`.
 */
export async function checkConclusions(
  run: Run,
  repo: string,
  sha: string,
  names: Array<string>,
  login: string,
) {
  const out = await gh(
    run,
    'api',
    '--paginate',
    `repos/${repo}/commits/${sha}/statuses?per_page=100`,
    '--jq',
    '.[] | {id, context, state, creator: .creator.login}',
  );
  const latest = new Map<string, Status>();
  for (const line of out.split('\n').filter(Boolean)) {
    const status = JSON.parse(line) as Status;
    // A status with the same context from another login is no proof.
    if (status.creator !== login) {
      continue;
    }
    if ((latest.get(status.context)?.id ?? -1) < status.id) {
      latest.set(status.context, status);
    }
  }
  return Object.fromEntries(
    names.map((name) => {
      const found = latest.get(name);
      return [name, found ? (conclusionOf[found.state] ?? 'pending') : 'missing'];
    }),
  );
}
