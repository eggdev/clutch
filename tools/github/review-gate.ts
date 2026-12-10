import type { Run } from '@tools/github/stack';

/**
 * Whether `pr status`, `pr wait` and `pr merge` require a finished agent review
 * of the PR head. Read from `origin/<base>:clutch.yaml` so a PR cannot disable
 * its own review gate. Defaults to `enforce` when omitted.
 */

const gateModes = ['off', 'enforce'] as const;
export type ReviewGateMode = (typeof gateModes)[number];

/** `agent_review.gate` in the text of a clutch.yaml, defaulting to `enforce`. A bad value throws. */
export function agentReviewGate(yaml: string): ReviewGateMode {
  const parsed = (yaml.trim() ? Bun.YAML.parse(yaml) : null) as { agent_review?: unknown } | null;
  const review = (parsed?.agent_review ?? {}) as Record<string, unknown>;
  const gate = review['gate'] ?? 'enforce';
  const mode = gateModes.find((each) => each === gate);
  if (!mode) {
    throw new Error(
      `agent_review.gate in clutch.yaml is ${JSON.stringify(gate)}. Use ${gateModes.join(', ')}.`,
    );
  }
  return mode;
}

/** `agent_review.gate` from `origin/<base>:clutch.yaml`, defaulting to `enforce` when absent. */
export async function reviewGateOf(run: Run, base: string): Promise<ReviewGateMode> {
  const shown = await run(['git', 'show', `origin/${base}:clutch.yaml`]);
  return shown.ok ? agentReviewGate(shown.out) : 'enforce';
}
