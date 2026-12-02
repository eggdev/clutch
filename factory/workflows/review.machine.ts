/** Ternary outcome returned by every workflow step. */
export type ReviewOutcome = 'pass' | 'fail' | 'cancel';
export type ReviewStepStatus = 'pending' | 'pass' | 'fail' | 'cancel';
export type ReviewStepId = 'council' | 'security' | 'verify';
export type ReviewStatus = 'running' | 'passed' | 'failed' | 'cancelled';

export type ReviewState = {
  readonly status: ReviewStatus;
  readonly revision: number;
  readonly round: number;
  readonly maxRounds: number;
  readonly council: ReviewStepStatus;
  readonly security: ReviewStepStatus;
  readonly verify: ReviewStepStatus;
};

//@ skip
export const workflowConfig = {
  name: 'review',
  description:
    'Run council review, security review and runtime verification; all three must pass on the same revision.',
  execution: 'parallel',
  maxRounds: 3,
  steps: [
    {
      id: 'council',
      dependsOn: [],
      required: true,
      agent: 'review',
      prompt:
        'Run multi-angle council review of the PR diff against architecture, review rules and acceptance criteria. Return WORKFLOW_OUTCOME: pass, fail or cancel.',
    },
    {
      id: 'security',
      dependsOn: [],
      required: true,
      agent: 'review',
      skill: 'audit-codebase',
      prompt:
        'Audit the PR diff for security, authorization, injection, secret handling and tenant-isolation risks. Return WORKFLOW_OUTCOME: pass, fail or cancel.',
    },
    {
      id: 'verify',
      dependsOn: [],
      required: true,
      agent: 'verify',
      skill: 'verify',
      prompt:
        'Exercise the changed behavior end to end and verify proof receipts match the PR head. Return WORKFLOW_OUTCOME: pass, fail or cancel.',
    },
  ],
} as const;

/** Creates the initial review workflow state. */
export function initialReviewState(maxRounds: number): ReviewState {
  //@ verify
  //@ pure
  //@ requires maxRounds >= 1
  //@ ensures \result.status === 'running' && \result.revision === 1 && \result.round === 1 && \result.round <= \result.maxRounds
  //@ ensures \result.council === 'pending' && \result.security === 'pending' && \result.verify === 'pending'
  return {
    status: 'running',
    revision: 1,
    round: 1,
    maxRounds,
    council: 'pending',
    security: 'pending',
    verify: 'pending',
  };
}

/**
 * Transitions the `review` join-gate workflow on one step outcome.
 * Proves:
 * - Approval (`passed`) requires `council === 'pass'`, `security === 'pass'` and `verify === 'pass'` on the same revision.
 * - Any failure before `maxRounds` resets all three gates to `pending` on a new revision so stale passes cannot leak through.
 * - A failure at `maxRounds` terminates as `failed`, and `cancel`/finished states are absorbing.
 */
export function transitionReview(
  state: ReviewState,
  step: ReviewStepId,
  outcome: ReviewOutcome,
): ReviewState {
  //@ verify
  //@ pure
  //@ requires state.round >= 1 && state.round <= state.maxRounds
  //@ ensures state.status !== 'running' ==> \result === state
  //@ ensures state.status === 'running' && outcome === 'cancel' ==> \result.status === 'cancelled'
  //@ ensures state.status === 'running' && \result.status === 'passed' ==> (\result.council === 'pass' && \result.security === 'pass' && \result.verify === 'pass')
  //@ ensures state.status === 'running' && outcome === 'fail' && state.round < state.maxRounds ==> (\result.status === 'running' && \result.round === state.round + 1 && \result.revision === state.revision + 1 && \result.council === 'pending' && \result.security === 'pending' && \result.verify === 'pending')
  //@ ensures state.status === 'running' && outcome === 'fail' && state.round >= state.maxRounds ==> \result.status === 'failed'
  if (state.status !== 'running') {
    return state;
  }
  if (outcome === 'cancel') {
    return {
      ...state,
      status: 'cancelled',
      council: step === 'council' ? 'cancel' : state.council,
      security: step === 'security' ? 'cancel' : state.security,
      verify: step === 'verify' ? 'cancel' : state.verify,
    };
  }
  if (outcome === 'fail') {
    if (state.round < state.maxRounds) {
      return {
        status: 'running',
        revision: state.revision + 1,
        round: state.round + 1,
        maxRounds: state.maxRounds,
        council: 'pending',
        security: 'pending',
        verify: 'pending',
      };
    }
    return {
      ...state,
      status: 'failed',
      council: step === 'council' ? 'fail' : state.council,
      security: step === 'security' ? 'fail' : state.security,
      verify: step === 'verify' ? 'fail' : state.verify,
    };
  }
  const nextCouncil: ReviewStepStatus = step === 'council' ? 'pass' : state.council;
  const nextSecurity: ReviewStepStatus = step === 'security' ? 'pass' : state.security;
  const nextVerify: ReviewStepStatus = step === 'verify' ? 'pass' : state.verify;
  const nextStatus: ReviewStatus =
    nextCouncil === 'pass' && nextSecurity === 'pass' && nextVerify === 'pass'
      ? 'passed'
      : 'running';
  return {
    status: nextStatus,
    revision: state.revision,
    round: state.round,
    maxRounds: state.maxRounds,
    council: nextCouncil,
    security: nextSecurity,
    verify: nextVerify,
  };
}
