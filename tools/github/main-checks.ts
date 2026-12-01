import { gh } from '@tools/github/github';
import type { Run } from '@tools/github/stack';

/** The required status checks of `branch`. */
export async function requiredChecks(run: Run, repo: string, branch: string) {
  const out = await gh(
    run,
    'api',
    `repos/${repo}/rules/branches/${branch}`,
    '--jq',
    '[.[] | select(.type == "required_status_checks") | .parameters.required_status_checks[].context]',
  );
  return [...new Set(JSON.parse(out) as Array<string>)];
}
