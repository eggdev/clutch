import type { PrStatus } from '@tools/github/status';

/**
 * The gates that `pr merge` names on their own, before its general "not
 * ready" refusal: a finished agent review of the head, and the screens and the
 * direction of a user-visible change. Neither the owner's word nor the judge
 * lifts them.
 */

/**
 * The `owner/repo` of a PR link, such as `https://github.com/acme/shop/pull/7`,
 * on any GitHub host. A link of another shape gives a placeholder to fill in.
 */
const repoOf = (url: string) =>
  /^https:\/\/[^/]+\/([^/]+\/[^/]+)\/pull\/\d+/u.exec(url)?.[1] ?? '<owner>/<repo>';

/**
 * Why PR `number` cannot merge for its agent review, or null. Each PR needs a
 * trusted review of its head with no blocking finding unless `agent_review.gate`
 * is `off`: one that is missing, still pending or ended in an error refuses the
 * merge, and so do blocking findings.
 */
export function reviewRefusal(number: string, status: PrStatus): string | null {
  if (status.agentReview.gate === 'off') {
    return null;
  }
  const short = status.head.slice(0, 7);
  const rerun = `local-ci rerun ${repoOf(status.url)}#${number} agent-review`;
  if (!status.agentReview.posted) {
    return `#${number} has no finished agent review of ${short}: ${status.agentReview.problem ?? 'none yet'}. Run \`${rerun}\` on the local CI host. When the review cannot run, such as when its CLI is logged out, fix the host first. Neither --owner nor a direct gh merge skips the review.`;
  }
  const blocking = status.agentReview.blocking ?? 0;
  if (blocking > 0) {
    return `The agent review of ${short} has ${blocking} blocking finding(s). Fix each one and push, and local CI reviews the new head. Read them with \`bun run pr findings ${number}\`.`;
  }
  return null;
}

/**
 * Refuses the PR when its screens gate or its proposals gate refuses, and
 * prints the notice of each observed gate.
 */
export function visibleChangeGates(status: PrStatus) {
  const gates = [status.screens, status.proposals];
  const refusal = gates.find((gate) => gate.refuse)?.refuse;
  if (refusal) {
    throw new Error(refusal);
  }
  for (const gate of gates) {
    if (gate.notice) {
      console.log(gate.notice);
    }
  }
}
