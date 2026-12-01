import { judge, trunkConfig } from '@tools/github/auto-merge';
import { checkConclusions, ciLogin } from '@tools/github/auto-merge-checks';
import { prFindings, unanswered } from '@tools/github/findings';
import { defaultBranch, must } from '@tools/github/github';
import type { Clock } from '@tools/github/github';
import { requiredChecks } from '@tools/github/main-checks';
import type { Run } from '@tools/github/stack';
import { waitForChecks } from '@tools/github/status';

/** The exit code of `pr merge` when the PR waits for the owner. */
const heldCode = 3;

type Review = {
  reviewDecision: string | null;
  mergeStateStatus: string;
  reviewRequests: Array<{ login?: string; slug?: string; name?: string }>;
  latestReviews: Array<{ author: { login: string }; state: string }>;
};

/**
 * Why GitHub still wants a person's review, or nothing. `pr merge` checks
 * this first, so a PR that needs a code owner's approval names the reviewer.
 */
function reviewProblem(number: string, pr: Review) {
  if (pr.reviewDecision === 'CHANGES_REQUESTED') {
    const who = pr.latestReviews
      .filter((review) => review.state === 'CHANGES_REQUESTED')
      .map((review) => `@${review.author.login}`);
    return `#${number} has changes requested by ${who.join(', ') || 'a reviewer'}. Address them, and ask in this session's thread for a new approval.`;
  }
  // A ruleset's code owner review leaves reviewDecision empty. GitHub then
  // reports the PR as blocked, with the code owners still requested.
  const blockedOnReview =
    pr.reviewDecision === null && pr.mergeStateStatus === 'BLOCKED' && pr.reviewRequests.length > 0;
  if (pr.reviewDecision === 'REVIEW_REQUIRED' || blockedOnReview) {
    const who = pr.reviewRequests.map((request) =>
      request.login ? `@${request.login}` : `the ${request.slug ?? request.name} team`,
    );
    return `#${number} needs an approving review from ${who.join(', ') || 'a code owner'} before it merges. Ask them in this session's thread.`;
  }
  return null;
}

/**
 * Merges PR `number` with the session's own login, on the owner's word. A PR
 * on the trunk merges plainly, pinned to `head`, even at the bottom of a
 * stack, and falls back to `gh stack merge` only when GitHub refuses it for
 * its stack. A PR on another PR merges through `gh stack merge`. Returns the
 * merge commit.
 */
async function mergeAsOwner(
  run: Run,
  number: string,
  pr: { baseRefName: string; trunk: string; head: string },
) {
  const { baseRefName, trunk, head } = pr;
  const viaStack = () =>
    must(run, ['gh', 'stack', 'merge', number, '--merge', '--yes'], { inherit: true });
  if (baseRefName === trunk) {
    // The bottom of a stack merges plainly too, and GitHub moves the PR above onto the trunk.
    const plain = await run(['gh', 'pr', 'merge', number, '--merge', '--match-head-commit', head]);
    if (!plain.ok && /stack/iu.test(`${plain.err}${plain.out}`)) {
      console.log(`GitHub counts #${number} as part of a stack. Merging through gh stack.`);
      await viaStack();
    } else if (!plain.ok) {
      throw new Error(`gh pr merge ${number} failed: ${plain.err || plain.out}`);
    }
  } else {
    // A PR on another PR merges into that branch, so only the stack merge takes it to the trunk.
    await viaStack();
  }
  return must(run, [
    'gh',
    'pr',
    'view',
    number,
    '--json',
    'mergeCommit',
    '--jq',
    '.mergeCommit.oid',
  ]);
}

/**
 * The merge commit of PR `number`. A PR in a stack merges through GitHub's
 * asynchronous merge API, so this waits until GitHub reports the merge.
 */
async function mergeCommit(
  run: Run,
  number: string,
  timing: { clock: Clock; timeout: number; interval: number },
) {
  const end = timing.clock.now() + timing.timeout;
  for (;;) {
    const sha = await must(run, [
      'gh',
      'pr',
      'view',
      number,
      '--json',
      'mergeCommit',
      '--jq',
      '.mergeCommit.oid // empty',
    ]);
    if (sha) {
      return sha;
    }
    if (timing.clock.now() >= end) {
      throw new Error(`GitHub reports no merge of #${number} before the timeout.`);
    }
    await timing.clock.sleep(timing.interval);
  }
}

/**
 * Refuses a merge on the owner's word unless each required check of the
 * default branch has a passing status from the local CI login on `head`, as
 * the judge reads them.
 */
async function trustedGreen(run: Run, number: string, trunk: string, head: string) {
  const repo = await must(run, [
    'gh',
    'repo',
    'view',
    '--json',
    'nameWithOwner',
    '--jq',
    '.nameWithOwner',
  ]);
  const names = await requiredChecks(run, repo, trunk);
  const checks = await checkConclusions(run, repo, head, names, await ciLogin(run));
  const red = Object.entries(checks).filter(([, conclusion]) => conclusion !== 'success');
  if (red.length > 0) {
    throw new Error(
      `#${number} has no passing local CI status for ${red.map(([name, conclusion]) => `${name} (${conclusion})`).join(', ')} at ${head.slice(0, 7)}.`,
    );
  }
}

/** A change that `pr merge` leaves out of the clean-checkout test: the local friction log. */
const notCode = /^\.clutch\/friction\.jsonl$/u;

/**
 * Refuses unless this checkout is a clean checkout at `origin/<trunk>`, so the
 * judge, the risk command and their dependencies are the default branch's
 * code, not the PR's.
 */
async function onTrunk(run: Run, trunk: string) {
  await must(run, ['git', 'fetch', '--quiet', 'origin', trunk]);
  const head = await must(run, ['git', 'rev-parse', 'HEAD']);
  const tip = await must(run, ['git', 'rev-parse', `origin/${trunk}`]);
  const porcelain = await must(run, ['git', 'status', '--porcelain']);
  const changed = porcelain
    .split('\n')
    .map((line) => line.trim().replace(/^\S+\s+/u, ''))
    .filter((file) => file && !notCode.test(file));
  if (head !== tip || changed.length > 0) {
    throw new Error(
      `pr merge runs the default branch's judge, so run it from a clean checkout at origin/${trunk}: git switch --detach origin/${trunk}, then run it again.`,
    );
  }
}

type OpenPr = Review & {
  baseRefName: string;
  headRefName: string;
  headRefOid: string;
  url?: string;
};

/**
 * The checks before the merge of an open PR, then the merge. Returns the merge
 * commit, or `heldCode` when the judge holds the PR.
 */
async function mergeOpen(
  run: Run,
  number: string,
  pr: OpenPr,
  clock: Clock,
  timing: { timeout: number; interval: number },
  options: { owner?: boolean },
): Promise<string | typeof heldCode> {
  const { baseRefName } = pr;
  const problem = reviewProblem(number, {
    // gh prints an empty reviewDecision as an empty string.
    reviewDecision: pr.reviewDecision || null,
    mergeStateStatus: pr.mergeStateStatus ?? '',
    reviewRequests: pr.reviewRequests ?? [],
    latestReviews: pr.latestReviews ?? [],
  });
  const link = pr.url ? ` The approve link: ${pr.url}/files` : '';
  if (problem) {
    throw new Error(`${problem}${link}`);
  }
  // Each finding of every head has a fix or a reason, so none drops out unseen.
  const open = unanswered(await prFindings(run, number));
  if (open.length > 0) {
    throw new Error(
      `#${number} has ${open.length} agent review finding(s) with no disposition: ${open.map((finding) => `${finding.level} ${finding.path}`).join(', ')}. Run \`bun run pr findings ${number}\`, fix each one or say why not in a "## Review disposition" comment, then merge.`,
    );
  }
  const trunk = await defaultBranch(run);
  if (!options.owner && baseRefName !== trunk) {
    throw new Error(
      `#${number} is stacked on ${baseRefName}. Merge the PR below it first, or merge the stack with --owner once the owner tells you to.`,
    );
  }
  // The owner's word skips the judge, never the checks.
  const { status, code } = await waitForChecks(run, number, clock, timing);
  if (code === 2) {
    throw new Error(`#${number} still has pending checks after the timeout.`);
  }
  if (status.counts.fail > 0) {
    throw new Error(
      `#${number} has ${status.counts.fail} failed check(s). Babysit it to green first: bun run pr failures ${number}`,
    );
  }
  // The owner's holds are the judge's to report, and the owner's word lifts them.
  if (!status.readyBeforeOwner) {
    throw new Error(`#${number} is not ready to merge. Read \`bun run pr status ${number}\`.`);
  }
  if (options.owner) {
    await trustedGreen(run, number, trunk, pr.headRefOid);
    return mergeAsOwner(run, number, { baseRefName, trunk, head: pr.headRefOid });
  }
  // The judge reads its settings from the default branch, so this PR cannot change them.
  const merged = await judge(
    run,
    { pr: number, head: pr.headRefOid },
    await trunkConfig(run, trunk),
  );
  if (!merged) {
    console.log(
      `#${number} waits for the owner. Ask in this session's thread${pr.url ? `, with this approve link: ${pr.url}/files` : ''}. Once they approve the head, run \`bun run pr merge ${number}\` again.`,
    );
    return heldCode;
  }
  return mergeCommit(run, number, { clock, ...timing });
}

/**
 * The latest local CI status of each required check on the head of the
 * default branch. Local CI's push mode posts them. It reports and never waits,
 * and a failed read is only a note.
 */
async function reportMain(run: Run, repo: string, trunk: string) {
  try {
    const sha = await must(run, ['gh', 'api', `repos/${repo}/commits/${trunk}`, '--jq', '.sha']);
    const names = await requiredChecks(run, repo, trunk);
    const checks = await checkConclusions(run, repo, sha, names, await ciLogin(run));
    const line = Object.entries(checks)
      .map(([name, conclusion]) => `${name} ${conclusion}`)
      .join(', ');
    console.log(
      `Local CI on ${trunk} at ${sha.slice(0, 7)}: ${line || 'no required checks'}. Read it again with \`gh api repos/${repo}/commits/${sha}/statuses\`.`,
    );
  } catch (error) {
    console.log(
      `Could not read local CI on ${trunk}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * Merges a PR with a merge commit, in the session that built it, as the
 * session's `gh` user. By default it runs the auto-merge judge in the
 * session, with the default branch's settings, and merges when the judge lets
 * the PR through. When the judge holds the PR, it prints the verdict and
 * returns `heldCode`. With `owner`, because the owner told the session to
 * merge, it merges without the judge: a PR in a stack with `gh stack merge`,
 * bottom up, and any other with a plain merge. GitHub can still count a PR as
 * stacked after the PRs below it merged, so a plain merge that GitHub refuses
 * for its stack retries through the stack. After the merge it reports local
 * CI's latest result on the default branch, without waiting for it. It
 * refuses while GitHub reports that the PR needs a review, while a check
 * fails, and while an agent review finding has no disposition.
 */
export async function merge(
  run: Run,
  number: string,
  clock: Clock,
  timing: { timeout: number; interval: number },
  options: { owner?: boolean } = {},
) {
  const out = await must(run, [
    'gh',
    'pr',
    'view',
    number,
    '--json',
    'baseRefName,headRefName,headRefOid,reviewDecision,mergeStateStatus,reviewRequests,latestReviews,state,mergeCommit,url',
  ]);
  const pr = JSON.parse(out) as OpenPr & {
    state?: string;
    mergeCommit?: { oid: string } | null;
  };
  await onTrunk(run, await defaultBranch(run));
  // The owner can merge the PR by hand after `merge` exited 3. Run again, and
  // `merge` goes on to the steps after the merge.
  const merged = pr.state === 'MERGED' && pr.mergeCommit ? pr.mergeCommit.oid : undefined;
  if (merged) {
    console.log(`#${number} is already merged.`);
  }
  const sha = merged ?? (await mergeOpen(run, number, pr, clock, timing, options));
  if (sha === heldCode) {
    return heldCode;
  }
  const trunk = await defaultBranch(run);
  await must(run, ['git', 'fetch', '--prune', 'origin']);
  console.log(`Merged #${number} as ${sha.slice(0, 7)}.`);
  const repo = await must(run, [
    'gh',
    'repo',
    'view',
    '--json',
    'nameWithOwner',
    '--jq',
    '.nameWithOwner',
  ]);
  await reportMain(run, repo, trunk);
  return 0;
}
