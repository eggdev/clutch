/** Ternary outcome returned by every workflow step. */
export type ImplementOutcome = 'pass' | 'fail' | 'cancel';
export type ImplementStepStatus = 'pending' | 'pass' | 'fail' | 'cancel';
export type ImplementStepId = 'general' | 'simplify' | 'prep-for-prod';
export type ImplementStatus = 'running' | 'passed' | 'failed' | 'cancelled';

export type ImplementState = {
  readonly status: ImplementStatus;
  readonly revision: number;
  readonly round: number;
  readonly maxRounds: number;
  readonly general: ImplementStepStatus;
  readonly simplify: ImplementStepStatus;
  readonly prepForProd: ImplementStepStatus;
};

//@ skip
export const workflowConfig = {
  name: 'implement',
  description:
    'Implement the issue, run a simplify efficiency pass, then prep for prod with the Emil craft pass before review.',
  execution: 'parallel',
  maxRounds: 2,
  steps: [
    {
      id: 'general',
      dependsOn: [],
      required: true,
      agent: 'implement',
      skill: 'deliver',
      prompt:
        'Implement the issue end to end following its plan, acceptance criteria and tests. Return WORKFLOW_OUTCOME: pass, fail or cancel.',
    },
    {
      id: 'simplify',
      dependsOn: ['general'],
      required: true,
      agent: 'implement',
      prompt:
        'Review your implementation and simplify it for clarity, minimalism and efficiency without dropping behavior or tests. Return WORKFLOW_OUTCOME: pass, fail or cancel.',
    },
    {
      id: 'prep-for-prod',
      dependsOn: ['simplify'],
      required: true,
      agent: 'implement',
      skill: 'deliver',
      prompt:
        'Run the Emil prep-for-prod craft pass, verify all acceptance criteria and run validate before handing off to review. Return WORKFLOW_OUTCOME: pass, fail or cancel.',
    },
  ],
} as const;

/** Creates the initial implementation workflow state. */
export function initialImplementState(maxRounds: number): ImplementState {
  //@ verify
  //@ pure
  //@ requires maxRounds >= 1
  //@ ensures \result.status === 'running' && \result.revision === 1 && \result.round === 1 && \result.round <= \result.maxRounds
  //@ ensures \result.general === 'pending' && \result.simplify === 'pending' && \result.prepForProd === 'pending'
  return {
    status: 'running',
    revision: 1,
    round: 1,
    maxRounds,
    general: 'pending',
    simplify: 'pending',
    prepForProd: 'pending',
  };
}

/** Updates one step field on `state` without altering other steps. */
function setImplementStep(
  state: ImplementState,
  step: ImplementStepId,
  value: ImplementStepStatus,
): ImplementState {
  //@ verify
  //@ pure
  return {
    ...state,
    general: step === 'general' ? value : state.general,
    simplify: step === 'simplify' ? value : state.simplify,
    prepForProd: step === 'prep-for-prod' ? value : state.prepForProd,
  };
}

/** Whether every prerequisite of `step` has passed on the current revision. */
function canPassImplementStep(state: ImplementState, step: ImplementStepId): boolean {
  //@ verify
  //@ pure
  if (step === 'simplify' && state.general !== 'pass') {
    return false;
  }
  if (step === 'prep-for-prod' && (state.general !== 'pass' || state.simplify !== 'pass')) {
    return false;
  }
  return true;
}

/**
 * Transitions the `implement` workflow on one step outcome.
 * Proves:
 * - Strict pipeline order: `simplify` requires `general === 'pass'`, `prep-for-prod` requires `simplify === 'pass'`.
 * - Completion (`passed`) requires `general === 'pass'`, `simplify === 'pass'` and `prepForProd === 'pass'` on the same revision.
 * - Rework resets all three steps and strictly increments `round` and `revision` up to `maxRounds`.
 * - `cancel` and finished states are absorbing.
 */
export function transitionImplement(
  state: ImplementState,
  step: ImplementStepId,
  outcome: ImplementOutcome,
): ImplementState {
  //@ verify
  //@ pure
  //@ requires state.round >= 1 && state.round <= state.maxRounds
  //@ ensures state.status !== 'running' ==> \result === state
  //@ ensures state.status === 'running' && outcome === 'cancel' ==> \result.status === 'cancelled'
  //@ ensures state.status === 'running' && \result.status === 'passed' ==> (\result.general === 'pass' && \result.simplify === 'pass' && \result.prepForProd === 'pass')
  //@ ensures state.status === 'running' && outcome === 'fail' && state.round < state.maxRounds ==> (\result.status === 'running' && \result.round === state.round + 1 && \result.revision === state.revision + 1 && \result.general === 'pending' && \result.simplify === 'pending' && \result.prepForProd === 'pending')
  //@ ensures state.status === 'running' && outcome === 'fail' && state.round >= state.maxRounds ==> \result.status === 'failed'
  if (state.status !== 'running') {
    return state;
  }
  if (outcome === 'cancel') {
    return { ...setImplementStep(state, step, 'cancel'), status: 'cancelled' };
  }
  if (outcome === 'fail') {
    if (state.round < state.maxRounds) {
      return {
        status: 'running',
        revision: state.revision + 1,
        round: state.round + 1,
        maxRounds: state.maxRounds,
        general: 'pending',
        simplify: 'pending',
        prepForProd: 'pending',
      };
    }
    return { ...setImplementStep(state, step, 'fail'), status: 'failed' };
  }
  if (!canPassImplementStep(state, step)) {
    return state;
  }
  const next = setImplementStep(state, step, 'pass');
  const nextStatus: ImplementStatus =
    next.general === 'pass' && next.simplify === 'pass' && next.prepForProd === 'pass'
      ? 'passed'
      : 'running';
  return { ...next, status: nextStatus };
}
