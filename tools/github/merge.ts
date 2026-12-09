import { judge, trunkConfig } from '@tools/github/auto-merge';
import { checkConclusions, ciLogin } from '@tools/github/auto-merge-checks';
import { prFindings, unanswered } from '@tools/github/findings';
import { defaultBranch, must, prWithHead } from '@tools/github/github';
import type { Clock } from '@tools/github/github';
import { requiredChecks } from '@tools/github/main-checks';
import { reviewRefusal, visibleChangeGates } from '@tools/github/merge-gates';
import { mergeAtHead, notBottom, openBelow } from '@tools/github/stack';
import type { Run } from '@tools/github/stack';
import { waitForChecks } from '@tools/github/status';
import type { Released } from '@tools/release/publish';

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
 * Merges PR `number` with the session's own login, on the owner's word, with
 * a plain merge pinned to `head`, the checked commit, and unlinks its GitHub
 * stack first when GitHub asks for that. Returns the merge commit.
 */
async function mergeAsOwner(
  run: Run,
  number: string,
  pr: { trunk: string; head: string; branch: string },
) {
  await mergeAtHead(run, { repo: '{owner}/{repo}', number, ...pr }, console.log);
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
 * Makes PR `number`, whose base `base` is not the default branch `trunk`, the
 * bottom of its stack on `trunk`, or refuses it. A PR with an open PR below it
 * is refused, with the bottom PR to merge first. A PR whose base has no open
 * PR and sits wholly in `trunk`, as the branch of a merged PR does, is pointed
 * at `trunk`. Then it waits until GitHub works out whether the PR merges.
 */
async function ontoTrunk(
  run: Run,
  pr: { number: string; base: string; trunk: string },
  timing: { clock: Clock; timeout: number; interval: number },
) {
  const { number, base, trunk } = pr;
  const { below } = await openBelow(base, trunk, (head) => prWithHead(run, head));
  const [bottom] = below;
  if (bottom !== undefined) {
    throw new Error(notBottom(number, bottom, trunk));
  }
  const ahead = await must(run, [
    'gh',
    'api',
    `repos/{owner}/{repo}/compare/${trunk}...${base}`,
    '--jq',
    '.ahead_by',
  ]);
  if (ahead !== '0') {
    throw new Error(
      `#${number} targets ${base}, which has no open PR and is not in ${trunk}. Open or merge the PR of ${base} first.`,
    );
  }
  await must(run, ['gh', 'pr', 'edit', number, '--base', trunk]);
  console.log(
    `#${number} targeted ${base}, which ${trunk} already holds. It now targets ${trunk}.`,
  );
  const end = timing.clock.now() + timing.timeout;
  const view = ['gh', 'pr', 'view', number, '--json', 'mergeable', '--jq', '.mergeable'];
  while ((await must(run, view)) === 'UNKNOWN' && timing.clock.now() < end) {
    await timing.clock.sleep(timing.interval);
  }
}

/** The merge commit of PR `number`, once GitHub reports the merge. */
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
  if (problem) {
    throw new Error(problem);
  }
  // Each finding of every head has a fix or a reason, so none drops out unseen.
  const open = unanswered(await prFindings(run, number));
  if (open.length > 0) {
    throw new Error(
      `#${number} has ${open.length} agent review finding(s) with no disposition: ${open.map((finding) => `${finding.level} ${finding.path}`).join(', ')}. Run \`bun run pr findings ${number}\`, fix each one or say why not in a "## Review disposition" comment, then merge.`,
    );
  }
  const trunk = await defaultBranch(run);
  if (baseRefName !== trunk) {
    await ontoTrunk(run, { number, base: baseRefName, trunk }, { clock, ...timing });
  }
  // The owner's word skips the judge, never the checks.
  const { status, code } = await waitForChecks(run, number, clock, timing);
  // The review of the head is required, so its own message comes before the general ones.
  const review = reviewRefusal(number, status);
  if (review) {
    throw new Error(review);
  }
  if (code === 2) {
    throw new Error(`#${number} still has pending checks after the timeout.`);
  }
  if (status.counts.fail > 0) {
    throw new Error(
      `#${number} has ${status.counts.fail} failed check(s). Babysit it to green first: bun run pr failures ${number}`,
    );
  }
  visibleChangeGates(status);
  // The owner's holds are the judge's to report, and the owner's word lifts them.
  if (!status.readyBeforeOwner) {
    throw new Error(`#${number} is not ready to merge. Read \`bun run pr status ${number}\`.`);
  }
  if (options.owner) {
    await trustedGreen(run, number, trunk, pr.headRefOid);
    return mergeAsOwner(run, number, { trunk, head: pr.headRefOid, branch: pr.headRefName });
  }
  // The judge reads its settings from the default branch, so this PR cannot change them.
  const merged = await judge(
    run,
    { pr: number, head: pr.headRefOid },
    await trunkConfig(run, trunk),
  );
  if (!merged) {
    console.log(
      `#${number} waits for the owner. Ask in this session's thread${pr.url ? ` about ${pr.url}` : ''}. The owner opened this PR with their own login, so GitHub will not let them approve it: once they agree in the thread, run \`bun run pr merge ${number} --owner\`.`,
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
 * What `pr merge` runs once the PR is merged. `pr.ts` passes the release of
 * tools/release/publish.ts and the deploy of tools/deploy.ts.
 */
export type AfterMerge = {
  /** Releases the default branch: its pending changesets and its tracker. */
  release: () => Promise<Released>;
  /** Deploys `sha`, the tip of the default branch, and proves it. Returns the exit code. */
  deploy: (sha: string) => Promise<number>;
};

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** What to run by hand when the release or the deploy after a merge did not finish. */
const publishByHand =
  'To publish, run `bun run release`; to deploy main, run `bun tools/deploy.ts deploy`.';

/**
 * Releases the default branch, then deploys the tip of the default branch.
 * The tip, not the merge commit: the release commit, or a newer merge, may
 * already sit on it, and a deploy of an older commit would roll that back.
 * Each step runs even when the other failed, and each prints its own result.
 * Returns 1 when either failed.
 */
async function ship(run: Run, after: AfterMerge, trunk: string) {
  let code = 0;
  try {
    // The release prints its result, and a lost push race says to run it again.
    const released = await after.release();
    if (released.outcome === 'raced') {
      code = 1;
    }
  } catch (error) {
    console.log(`The release failed: ${reason(error)}`);
    code = 1;
  }
  try {
    await must(run, ['git', 'fetch', '--quiet', 'origin', trunk]);
    const tip = await must(run, ['git', 'rev-parse', `origin/${trunk}`]);
    if ((await after.deploy(tip)) !== 0) {
      code = 1;
    }
  } catch (error) {
    console.log(`The deploy failed: ${reason(error)}`);
    code = 1;
  }
  if (code !== 0) {
    console.log(`The PR is merged. Fix what the lines above name. ${publishByHand}`);
  }
  return code;
}

/**
 * Merges a PR with a merge commit, in the session that built it, as the
 * session's `gh` user. By default it runs the auto-merge judge in the
 * session, with the default branch's settings, and merges when the judge lets
 * the PR through. When the judge holds the PR, it prints the verdict and
 * returns `heldCode`. With `owner`, because the owner told the session to
 * merge, it merges without the judge. Either way it makes only a plain merge
 * pinned to the checked head. It refuses a PR above the bottom of its stack,
 * points the bottom PR at the default branch when its base already merged,
 * unlinks a linked GitHub stack, and after the merge points the next PR at
 * the default branch. See `mergeAtHead` in stack.ts.
 * After the merge it releases the default branch and deploys its tip,
 * through `after`, then reports local CI's latest result on the default
 * branch, without waiting for it. It returns 1 when the release or the
 * deploy failed. A PR that is already merged is refused with what to run by
 * hand, so `merge` never releases or deploys outside its own merge. It runs
 * only from a clean checkout of the default
 * branch, and refuses a PR that is not ready, that GitHub says needs a
 * review, that has a failed check, that has an agent review finding with no
 * disposition, that has no finished agent review of its head, or whose
 * user-visible change shows no screens of its head or names no direction.
 */
export async function merge(
  run: Run,
  number: string,
  clock: Clock,
  timing: { timeout: number; interval: number },
  options: { owner?: boolean; after: AfterMerge },
) {
  const out = await must(run, [
    'gh',
    'pr',
    'view',
    number,
    '--json',
    'baseRefName,headRefName,headRefOid,reviewDecision,mergeStateStatus,reviewRequests,latestReviews,state,url',
  ]);
  const pr = JSON.parse(out) as OpenPr & { state?: string };
  if (pr.state === 'MERGED') {
    console.log(`#${number} is already merged. ${publishByHand}`);
    return 1;
  }
  await onTrunk(run, await defaultBranch(run));
  const sha = await mergeOpen(run, number, pr, clock, timing, options);
  if (sha === heldCode) {
    return heldCode;
  }
  const trunk = await defaultBranch(run);
  await must(run, ['git', 'fetch', '--prune', 'origin']);
  console.log(`Merged #${number} as ${sha.slice(0, 7)}.`);
  const shipped = await ship(run, options.after, trunk);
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
  return shipped;
}
