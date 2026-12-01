import { checkConclusions, ciLogin } from '@tools/github/auto-merge-checks';
import { hasMarker, mergeJudged } from '@tools/github/auto-merge-enable';
import {
  blockers,
  dryRunComment,
  kindProblem,
  lastStepOn,
  marker,
  modes,
  nextStep,
  noVerdictYet,
  revertProblems,
  steps,
  verdictText,
} from '@tools/github/auto-merge-rules';
import type { Config, Facts, Mode, Pr, Step } from '@tools/github/auto-merge-rules';
import { autoMerged } from '@tools/github/auto-revert';
import { botKind, gardeningProblems, renovateProblems } from '@tools/github/bot-rule';
import type { ChangedFile } from '@tools/github/bot-rule';
import { contractBreaks } from '@tools/github/contract-breaks';
import { gh, must } from '@tools/github/github';
import { requiredChecks } from '@tools/github/main-checks';
import { majorChange } from '@tools/github/major-change';
import type { Run } from '@tools/github/stack';

/**
 * Decides whether a pull request may merge without a person, and acts on
 * `automerge` in clutch.yaml. `step` sets how far auto-merge reaches: `bots`
 * takes Renovate and gardening PRs that pass the bot rule, `low` also takes
 * low-risk agent PRs, and `medium` also takes medium-risk ones. `on` merges
 * each PR that may merge, as the session's `gh` user, and never while a
 * required check is red on the default branch, except for a revert. `dry-run`
 * and `on` comment a verdict once for each head commit of an agent PR, so the
 * owner can grade it: at the step for `dry-run`, and at the next step for
 * `on`. `off` only prints. The approval of `automerge.owner` on the head lifts
 * the tier, a weaker journey and a contract break, so a PR that waits for the
 * owner merges once they approve.
 *
 * `bun run pr merge` runs the judge in the session. It reads clutch.yaml and
 * the guardrail list from the default branch with `git show`, so a pull
 * request cannot change the settings that judge it. The judge's code and
 * `.clutch/risk.yaml` still come from the session's checkout, which is weaker
 * than the workflow that ran from the base checkout. See
 * .agents/skills/deliver/references/pull-requests.md#auto-merge.
 */

/** `git show origin/<trunk>:<file>`, or undefined when the default branch has no such file. */
async function onTrunk(run: Run, trunk: string, file: string) {
  const shown = await run(['git', 'show', `origin/${trunk}:${file}`]);
  return shown.ok ? shown.out : undefined;
}

/** `automerge` in clutch.yaml. A project without it is `off`, and the step defaults to `bots`. */
function parseConfig(text: string | undefined): Config {
  const config = (text ? Bun.YAML.parse(text) : {}) as Record<string, unknown> | null;
  const automerge = (config?.['automerge'] ?? {}) as {
    mode?: unknown;
    step?: unknown;
    owner?: unknown;
  };
  const mode = automerge.mode ?? 'off';
  const step = automerge.step ?? 'bots';
  if (!(modes as ReadonlyArray<unknown>).includes(mode)) {
    throw new Error(`clutch.yaml: automerge.mode must be one of ${modes.join(', ')}.`);
  }
  if (!(steps as ReadonlyArray<unknown>).includes(step)) {
    throw new Error(`clutch.yaml: automerge.step must be one of ${steps.join(', ')}.`);
  }
  const owner =
    typeof automerge.owner === 'string' && automerge.owner ? automerge.owner : undefined;
  return { mode: mode as Mode, step: step as Step, ...(owner === undefined ? {} : { owner }) };
}

/** `automerge` in the default branch's clutch.yaml, after a fetch. */
export async function trunkConfig(run: Run, trunk: string) {
  await must(run, ['git', 'fetch', '--quiet', 'origin', trunk]);
  return parseConfig(await onTrunk(run, trunk, 'clutch.yaml'));
}

/**
 * Whether `owner` approved `sha`: their latest review that approves or asks
 * for changes approves, and names that commit. A review on an older head, or
 * a later request for changes, does not count.
 */
export async function ownerApproved(
  run: Run,
  repo: string,
  pr: string,
  sha: string,
  owner?: string,
) {
  if (!owner) {
    return false;
  }
  const out = await gh(
    run,
    'api',
    '--paginate',
    `repos/${repo}/pulls/${pr}/reviews`,
    '--jq',
    `.[] | select(.user.login == "${owner}" and (.state == "APPROVED" or .state == "CHANGES_REQUESTED")) | [.state, .commit_id] | @tsv`,
  );
  const last = out.split('\n').findLast(Boolean)?.split('\t');
  return last?.[0] === 'APPROVED' && last[1] === sha;
}

/** The check that agent review reports. */
const agentReview = 'agent-review';

/** The title of the annotation that agent review writes for an `owner` finding. */
const ownerAnnotation = 'Owner review needed';

/**
 * The `owner` findings of the latest agent-review run on `sha`: the messages of
 * its "Owner review needed" annotations. Only the GitHub Actions app's run
 * counts, and only that job can write its annotations, so an agent cannot
 * remove one the way it could remove a label.
 */
export async function ownerFindings(run: Run, repo: string, sha: string) {
  const ids = await gh(
    run,
    'api',
    `repos/${repo}/commits/${sha}/check-runs?check_name=${agentReview}&per_page=100`,
    '--jq',
    `.check_runs[] | select(.app.slug == "github-actions") | .id`,
  );
  const latest = Math.max(0, ...ids.split('\n').filter(Boolean).map(Number));
  if (latest === 0) {
    return [];
  }
  const out = await gh(
    run,
    'api',
    `repos/${repo}/check-runs/${latest}/annotations`,
    '--jq',
    `.[] | select(.title == "${ownerAnnotation}") | .message`,
  );
  return out.split('\n').filter(Boolean);
}

async function riskTier(run: Run, defaultBranch: string, sha: string) {
  const out = await must(run, [
    'bun',
    'tools/clutch.ts',
    'risk',
    '--base',
    `origin/${defaultBranch}`,
    '--head',
    sha,
    '--json',
  ]);
  return (JSON.parse(out) as { tier: string }).tier;
}

/**
 * One line of the files listing as a `ChangedFile`. The listing gives `null`
 * for a patch or an old path that GitHub left out, and a rule that asks for
 * "no patch" must see none.
 */
function changedFile(line: string): ChangedFile {
  const file = JSON.parse(line) as {
    filename: string;
    patch?: string | null;
    previous_filename?: string | null;
  };
  return {
    filename: file.filename,
    ...(typeof file.patch === 'string' ? { patch: file.patch } : {}),
    ...(file.previous_filename ? { previous: file.previous_filename } : {}),
  };
}

/** The changed files of a pull request, with their diffs. */
export async function changedFiles(
  run: Run,
  repo: string,
  pr: string,
): Promise<Array<ChangedFile>> {
  const out = await gh(
    run,
    'api',
    '--paginate',
    `repos/${repo}/pulls/${pr}/files?per_page=100`,
    '--jq',
    '.[] | {filename, patch, previous_filename}',
  );
  return out.split('\n').filter(Boolean).map(changedFile);
}

/**
 * The patterns of tools/guardrail-files.json on the default branch, so a PR
 * cannot change the list that judges it. None without the file.
 */
async function guardrails(run: Run, trunk: string): Promise<Array<string>> {
  const text = await onTrunk(run, trunk, 'tools/guardrail-files.json');
  return text ? (JSON.parse(text) as { patterns: Array<string> }).patterns : [];
}

/** A conclusion that makes a check red. */
const red = new Set(['failure', 'error']);

/** Each required check that is red on the latest commit of `branch`. A pending check is not red. */
async function redOn(run: Run, repo: string, branch: string, names: Array<string>, login: string) {
  const sha = await gh(run, 'api', `repos/${repo}/commits/${branch}`, '--jq', '.sha');
  const checks = await checkConclusions(run, repo, sha, names, login);
  return names.filter((name) => checks[name] !== undefined && red.has(checks[name]));
}

/**
 * Judges PR `pr` at the head `head` and acts on the verdict. Returns whether
 * it merged the PR.
 */
export async function judge(
  run: Run,
  target: { pr: string; head: string },
  config: Config,
  log: (line: string) => void = console.log,
): Promise<boolean> {
  const { mode, step } = config;
  const repo = await gh(run, 'repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner');
  const defaultBranch = await gh(
    run,
    'repo',
    'view',
    '--json',
    'defaultBranchRef',
    '--jq',
    '.defaultBranchRef.name',
  );
  const pr = JSON.parse(
    await gh(
      run,
      'pr',
      'view',
      target.pr,
      '--json',
      'state,isDraft,baseRefName,headRefName,headRefOid,author',
    ),
  ) as Pr;
  if (pr.headRefOid !== target.head) {
    log(`The head moved from ${target.head} to ${pr.headRefOid}. Judge the new head.`);
    return false;
  }
  const login = await ciLogin(run);
  const kind = kindProblem(pr, login);
  if (kind) {
    log(`Not judged: ${kind}`);
    return false;
  }
  const bot = botKind(pr.headRefName);
  const names = await requiredChecks(run, repo, defaultBranch);
  const tier = await riskTier(run, defaultBranch, pr.headRefOid);
  // Read once: the bot rule, the contract breaks and the major change judge the same files.
  const changed = await changedFiles(run, repo, target.pr);
  const approved = await ownerApproved(run, repo, target.pr, pr.headRefOid, config.owner);
  let botProblems: Array<string> = [];
  if (bot === 'renovate') {
    botProblems = renovateProblems(changed);
  } else if (bot === 'gardening') {
    botProblems = gardeningProblems(changed, tier, await guardrails(run, defaultBranch), approved);
  } else if (bot === 'revert') {
    botProblems = await revertProblems(pr.headRefName, tier, (n) => autoMerged(run, repo, n));
  }
  const checks = await checkConclusions(run, repo, pr.headRefOid, names, login);
  // Loaded here because `pr status` imports this file, and a project's `pr` runs without TypeScript.
  const { weakerJourneys: weaker } = await import('@tools/github/weaker-journeys');
  const native = await checkConclusions(
    run,
    repo,
    pr.headRefOid,
    ['native-ios', 'native-android'],
    login,
  );
  const facts: Facts = {
    native,
    pr,
    trusted: login,
    defaultBranch,
    tier,
    checks,
    weakerJourneys: await weaker(run, defaultBranch, pr.headRefOid),
    breaks: await contractBreaks(run, repo, changed, pr.headRefOid),
    major: await majorChange(run, repo, target.pr, changed),
    botProblems,
    mainRed: await redOn(run, repo, defaultBranch, names, login),
    ownerApproved: approved,
  };
  const reasons = blockers(facts, step);
  const verdict = verdictText(reasons, step, facts.ownerApproved);
  if (mode === 'on' && reasons.length === 0) {
    await mergeJudged(run, repo, target.pr, pr.headRefOid, step);
    log(`${verdict}\nMerged.`);
    return true;
  }
  if (mode === 'off' || bot) {
    log(verdict);
    return false;
  }
  if (lastStepOn(mode, step)) {
    log(`${verdict}\nNo dry-run comment: the step ${step} is the last.`);
    return false;
  }
  const calibrate = mode === 'on' ? nextStep(step) : step;
  const graded = blockers(facts, calibrate);
  const wait = noVerdictYet(facts);
  if (wait) {
    log(`${verdict}\nNo dry-run comment: ${wait}`);
    return false;
  }
  if (await hasMarker(run, repo, target.pr, marker(pr.headRefOid))) {
    log(`${verdict}\nThe dry-run comment for this head is already there.`);
    return false;
  }
  await gh(run, 'pr', 'comment', target.pr, '--body', dryRunComment(facts, graded, calibrate));
  log(`${verdict}\nPosted the dry-run comment for the step ${calibrate}.`);
  return false;
}
