/** Ternary outcome returned by every workflow step. */
export type PlanOutcome = 'pass' | 'fail' | 'cancel';
export type PlanStepStatus = 'pending' | 'pass' | 'fail' | 'cancel';
export type PlanStepId = 'scope' | 'prototype' | 'finalize-spec';
export type PlanStatus = 'running' | 'passed' | 'failed' | 'cancelled';

export type PlanState = {
  readonly status: PlanStatus;
  readonly revision: number;
  readonly round: number;
  readonly maxRounds: number;
  readonly scope: PlanStepStatus;
  readonly prototype: PlanStepStatus;
  readonly finalizeSpec: PlanStepStatus;
};

//@ skip
export const workflowConfig = {
  name: 'plan',
  description:
    'Scope an issue, optionally prototype ambiguous product or UI work, and finalize the spec.',
  execution: 'parallel',
  maxRounds: 2,
  steps: [
    {
      id: 'scope',
      dependsOn: [],
      required: true,
      agent: 'spec',
      prompt:
        'Extract the outcome, constraints, affected files and open product decisions. Return WORKFLOW_OUTCOME: pass, fail or cancel.',
    },
    {
      id: 'prototype',
      dependsOn: ['scope'],
      required: false,
      agent: 'spec',
      prompt:
        'When product direction or UI behavior is ambiguous, build or evaluate a quick prototype; otherwise return WORKFLOW_OUTCOME: pass.',
    },
    {
      id: 'finalize-spec',
      dependsOn: ['scope'],
      required: true,
      agent: 'spec',
      prompt:
        'Write Steps, Files, Acceptance criteria and Verify into the issue record. Return WORKFLOW_OUTCOME: pass, fail or cancel.',
    },
  ],
} as const;

/** Creates the initial planning workflow state. */
export function initialPlanState(maxRounds: number): PlanState {
  //@ verify
  //@ pure
  //@ requires maxRounds >= 1
  //@ ensures \result.status === 'running' && \result.revision === 1 && \result.round === 1 && \result.round <= \result.maxRounds
  //@ ensures \result.scope === 'pending' && \result.prototype === 'pending' && \result.finalizeSpec === 'pending'
  return {
    status: 'running',
    revision: 1,
    round: 1,
    maxRounds,
    scope: 'pending',
    prototype: 'pending',
    finalizeSpec: 'pending',
  };
}

/** Whether all required planning steps passed on the current revision (prototype is optional). */
export function isPlanComplete(state: PlanState): boolean {
  //@ verify
  //@ pure
  //@ ensures \result === (state.scope === 'pass' && state.finalizeSpec === 'pass')
  return state.scope === 'pass' && state.finalizeSpec === 'pass';
}

/**
 * Transitions the `plan` workflow on one step outcome.
 * Proves:
 * - Finished states are absorbing.
 * - `cancel` immediately transitions to `cancelled`.
 * - `passed` requires `scope === 'pass'` and `finalizeSpec === 'pass'` (`prototype` stays optional).
 * - Rework resets all step statuses and strictly increments `round` and `revision` up to `maxRounds`.
 */
export function transitionPlan(
  state: PlanState,
  step: PlanStepId,
  outcome: PlanOutcome,
): PlanState {
  //@ verify
  //@ pure
  //@ requires state.round >= 1 && state.round <= state.maxRounds
  //@ ensures state.status !== 'running' ==> \result === state
  //@ ensures state.status === 'running' && outcome === 'cancel' ==> \result.status === 'cancelled'
  //@ ensures state.status === 'running' && \result.status === 'passed' ==> (\result.scope === 'pass' && \result.finalizeSpec === 'pass')
  //@ ensures state.status === 'running' && outcome === 'fail' && state.round < state.maxRounds ==> (\result.status === 'running' && \result.round === state.round + 1 && \result.revision === state.revision + 1 && \result.scope === 'pending' && \result.prototype === 'pending' && \result.finalizeSpec === 'pending')
  //@ ensures state.status === 'running' && outcome === 'fail' && state.round >= state.maxRounds ==> \result.status === 'failed'
  if (state.status !== 'running') {
    return state;
  }
  if (outcome === 'cancel') {
    return {
      ...state,
      status: 'cancelled',
      scope: step === 'scope' ? 'cancel' : state.scope,
      prototype: step === 'prototype' ? 'cancel' : state.prototype,
      finalizeSpec: step === 'finalize-spec' ? 'cancel' : state.finalizeSpec,
    };
  }
  if (outcome === 'fail') {
    if (state.round < state.maxRounds) {
      return {
        status: 'running',
        revision: state.revision + 1,
        round: state.round + 1,
        maxRounds: state.maxRounds,
        scope: 'pending',
        prototype: 'pending',
        finalizeSpec: 'pending',
      };
    }
    return {
      ...state,
      status: 'failed',
      scope: step === 'scope' ? 'fail' : state.scope,
      prototype: step === 'prototype' ? 'fail' : state.prototype,
      finalizeSpec: step === 'finalize-spec' ? 'fail' : state.finalizeSpec,
    };
  }
  if ((step === 'prototype' || step === 'finalize-spec') && state.scope !== 'pass') {
    return state;
  }
  const nextScope: PlanStepStatus = step === 'scope' ? 'pass' : state.scope;
  const nextPrototype: PlanStepStatus = step === 'prototype' ? 'pass' : state.prototype;
  const nextFinalize: PlanStepStatus = step === 'finalize-spec' ? 'pass' : state.finalizeSpec;
  const nextStatus: PlanStatus =
    nextScope === 'pass' && nextFinalize === 'pass' ? 'passed' : 'running';
  return {
    status: nextStatus,
    revision: state.revision,
    round: state.round,
    maxRounds: state.maxRounds,
    scope: nextScope,
    prototype: nextPrototype,
    finalizeSpec: nextFinalize,
  };
}
