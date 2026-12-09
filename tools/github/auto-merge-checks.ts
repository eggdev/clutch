import { gh } from '@tools/github/github';
import type { Run } from '@tools/github/stack';

/**
 * The checks of a commit, as the merge gate reads them. The one-way-door tier
 * lists this file with auto-merge.ts, since a check read here decides a merge.
 * It is split out so that auto-merge.ts stays within its line budget.
 *
 * GitHub Actions runs the CI checks and reports a check run for each. Local CI
 * (apps/local-ci) runs the agent review and the promoter's reruns on the
 * owner's machine, and posts a commit status for each with its `gh` login. The
 * gate trusts a check run of the GitHub Actions app and a status that this
 * login created, and for one check the newer of the two. A status is weaker
 * proof than a check run: any token of that login can post one, so it is only
 * as strong as the owner's own credentials. See decision record 0016.
 */

/** The app whose check runs count. */
const actionsApp = 'github-actions';

/**
 * The login whose commit statuses count: `CLUTCH_CI_LOGIN`, else the `gh`
 * user. Local CI posts with the owner's `gh` login, so the default fits a
 * session on the same machine.
 */
export async function ciLogin(run: Run, env: Record<string, string | undefined> = process.env) {
  const configured = env['CLUTCH_CI_LOGIN']?.trim();
  return configured || (await gh(run, 'api', 'user', '--jq', '.login'));
}

type Status = { id: number; context: string; state: string; creator: string | null; at: string };
type CheckRun = {
  name: string;
  status: string;
  conclusion: string | null;
  app: string | null;
  at: string;
};

/** The conclusion of a commit status, in the words of a check run. */
const conclusionOf: Record<string, string> = {
  success: 'success',
  failure: 'failure',
  error: 'error',
  pending: 'pending',
};

/** The conclusion of a check run. A skipped or neutral run passes; one that has not ended is pending. */
function runConclusion(check: CheckRun) {
  if (check.status !== 'completed') {
    return 'pending';
  }
  if (
    check.conclusion === 'success' ||
    check.conclusion === 'neutral' ||
    check.conclusion === 'skipped'
  ) {
    return 'success';
  }
  return check.conclusion === 'cancelled' || check.conclusion === 'stale' ? 'error' : 'failure';
}

/** Each line of `out` as JSON. */
const lines = <T>(out: string) =>
  out
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as T);

/**
 * The conclusion of each check in `names` on commit `sha`: the latest status
 * that `login` created, or the latest check run of the GitHub Actions app,
 * whichever is newer. A check with neither is `missing`.
 */
export async function checkConclusions(
  run: Run,
  repo: string,
  sha: string,
  names: Array<string>,
  login: string,
) {
  const statuses = lines<Status>(
    await gh(
      run,
      'api',
      '--paginate',
      `repos/${repo}/commits/${sha}/statuses?per_page=100`,
      '--jq',
      '.[] | {id, context, state, creator: .creator.login, at: .created_at}',
    ),
  );
  const runs = lines<CheckRun>(
    await gh(
      run,
      'api',
      '--paginate',
      `repos/${repo}/commits/${sha}/check-runs?per_page=100`,
      '--jq',
      '.check_runs[] | {name, status, conclusion, app: .app.slug, at: (.completed_at // .started_at)}',
    ),
  );
  const latest = new Map<string, { conclusion: string; at: string; id: number }>();
  const keep = (name: string, found: { conclusion: string; at: string; id: number }) => {
    const prior = latest.get(name);
    if (!prior || prior.at < found.at || (prior.at === found.at && prior.id < found.id)) {
      latest.set(name, found);
    }
  };
  // A status from another login, or a check run of another app, is no proof.
  for (const status of statuses.filter((each) => each.creator === login)) {
    keep(status.context, {
      conclusion: conclusionOf[status.state] ?? 'pending',
      at: status.at,
      id: status.id,
    });
  }
  for (const check of runs.filter((each) => each.app === actionsApp)) {
    keep(check.name, { conclusion: runConclusion(check), at: check.at ?? '', id: 0 });
  }
  return Object.fromEntries(names.map((name) => [name, latest.get(name)?.conclusion ?? 'missing']));
}
