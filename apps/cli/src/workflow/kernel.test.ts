import { describe, expect, test } from 'bun:test';

import {
  allRequiredPassed,
  applyStepOutcome,
  eligibleStepIds,
  initialWorkflowState,
  isStepEligible,
  prerequisitesMet,
  remainingRounds,
} from '@/workflow/kernel.machine';
import type { StepSpec } from '@/workflow/kernel.machine';
import { validateWorkflowConfig } from '@/workflow/schema';

describe('workflow kernel machine', () => {
  const reviewSpecs: ReadonlyArray<StepSpec> = [
    { id: 'verify', dependsOn: [], required: true },
    { id: 'council', dependsOn: [], required: true },
    { id: 'security', dependsOn: [], required: true },
  ];

  const implementSpecs: ReadonlyArray<StepSpec> = [
    { id: 'general', dependsOn: [], required: true },
    { id: 'simplify', dependsOn: ['general'], required: true },
    { id: 'prep-for-prod', dependsOn: ['simplify'], required: true },
  ];

  test('orders eligible steps alphabetically and limits sequential mode to the first step', () => {
    const state = initialWorkflowState(reviewSpecs, 2);
    expect(eligibleStepIds(reviewSpecs, state, 'parallel')).toEqual([
      'council',
      'security',
      'verify',
    ]);
    expect(eligibleStepIds(reviewSpecs, state, 'sequential')).toEqual(['council']);
  });

  test('gates completion until every required step passes on the current revision', () => {
    let state = initialWorkflowState(reviewSpecs, 2);
    state = applyStepOutcome(reviewSpecs, state, 'council', 'pass');
    expect(state.status).toBe('running');
    expect(allRequiredPassed(reviewSpecs, state)).toBe(false);

    state = applyStepOutcome(reviewSpecs, state, 'security', 'pass');
    expect(state.status).toBe('running');

    state = applyStepOutcome(reviewSpecs, state, 'verify', 'pass');
    expect(state.status).toBe('passed');
    expect(allRequiredPassed(reviewSpecs, state)).toBe(true);
    expect(eligibleStepIds(reviewSpecs, state, 'parallel')).toEqual([]);

    expect(applyStepOutcome(reviewSpecs, state, 'verify', 'fail')).toEqual(state);
  });

  test('resets all steps on rework failure so stale passes never satisfy the gate', () => {
    let state = initialWorkflowState(reviewSpecs, 2);
    state = applyStepOutcome(reviewSpecs, state, 'council', 'pass');
    state = applyStepOutcome(reviewSpecs, state, 'security', 'pass');
    expect(remainingRounds(state)).toBe(1);

    state = applyStepOutcome(reviewSpecs, state, 'verify', 'fail');
    expect(state.status).toBe('running');
    expect(state.round).toBe(2);
    expect(state.revision).toBe(2);
    expect(remainingRounds(state)).toBe(0);
    expect(allRequiredPassed(reviewSpecs, state)).toBe(false);
    expect(eligibleStepIds(reviewSpecs, state, 'parallel')).toEqual([
      'council',
      'security',
      'verify',
    ]);

    state = applyStepOutcome(reviewSpecs, state, 'verify', 'fail');
    expect(state.status).toBe('failed');
    expect(eligibleStepIds(reviewSpecs, state, 'parallel')).toEqual([]);
  });

  test('enforces step prerequisites and absorbing cancellation', () => {
    let state = initialWorkflowState(implementSpecs, 2);
    const simplify = implementSpecs[1];
    expect(simplify).toBeDefined();
    if (simplify) {
      expect(prerequisitesMet(simplify, state)).toBe(false);
      expect(isStepEligible(simplify, state)).toBe(false);
    }

    state = applyStepOutcome(implementSpecs, state, 'general', 'pass');
    expect(eligibleStepIds(implementSpecs, state, 'parallel')).toEqual(['simplify']);

    state = applyStepOutcome(implementSpecs, state, 'simplify', 'cancel');
    expect(state.status).toBe('cancelled');
    expect(eligibleStepIds(implementSpecs, state, 'parallel')).toEqual([]);
    expect(applyStepOutcome(implementSpecs, state, 'prep-for-prod', 'pass')).toEqual(state);
  });
});

describe('workflow schema validation', () => {
  test('accepts valid acyclic workflow configurations', () => {
    const result = validateWorkflowConfig(
      {
        name: 'implement',
        description: 'General pass, simplify pass and prep-for-prod.',
        execution: 'parallel',
        maxRounds: 2,
        steps: [
          { id: 'general', dependsOn: [], required: true, agent: 'implement' },
          { id: 'simplify', dependsOn: ['general'], required: true, agent: 'implement' },
          { id: 'prep-for-prod', dependsOn: ['simplify'], required: true, agent: 'implement' },
        ],
      },
      'implement',
    );
    expect(result.problems).toEqual([]);
    expect(result.config?.name).toBe('implement');
  });

  test('rejects cycles, duplicate IDs, unknown prerequisites and mismatched names', () => {
    const cyclic = validateWorkflowConfig(
      {
        name: 'other',
        description: 'Broken cycle',
        execution: 'parallel',
        maxRounds: 1,
        steps: [
          { id: 'alpha', dependsOn: ['beta'], required: true },
          { id: 'beta', dependsOn: ['alpha', 'missing'], required: false },
        ],
      },
      'review',
    );
    expect(cyclic.config).toBeUndefined();
    expect(cyclic.problems.some((p) => p.key === 'name')).toBe(true);
    expect(cyclic.problems.some((p) => p.reason.includes('Unknown prerequisite'))).toBe(true);
    expect(cyclic.problems.some((p) => p.reason.includes('cycle'))).toBe(true);
  });
});
