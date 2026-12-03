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

  test('sorts by UTF-16 code units rather than locale or Unicode code point', () => {
    const specs = ['a', 'Z', '😀', '\uE000', 'a-1'].map((id) => ({
      id,
      dependsOn: [],
      required: true,
    }));
    const state = initialWorkflowState(specs, 1);
    expect(eligibleStepIds(specs, state, 'parallel')).toEqual(['Z', 'a', 'a-1', '😀', '\uE000']);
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

    expect(applyStepOutcome(implementSpecs, state, 'simplify', 'pass')).toBe(state);
    expect(applyStepOutcome(implementSpecs, state, 'unknown', 'pass')).toBe(state);
    state = applyStepOutcome(implementSpecs, state, 'general', 'pass');
    expect(state.steps).toEqual([
      { id: 'general', status: 'pass', revision: 1 },
      { id: 'simplify', status: 'pending', revision: 1 },
      { id: 'prep-for-prod', status: 'pending', revision: 1 },
    ]);
    expect(applyStepOutcome(implementSpecs, state, 'general', 'pass')).toBe(state);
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
        execution: 'parallel',
        maxRounds: 2,
        steps: [
          { id: 'general', dependsOn: [], required: true },
          { id: 'simplify', dependsOn: ['general'], required: true },
          { id: 'prep-for-prod', dependsOn: ['simplify'], required: true },
        ],
      },
      {
        description: 'General pass, simplify pass and prep-for-prod.',
        steps: {
          general: { agent: 'implement' },
          simplify: { agent: 'implement' },
          'prep-for-prod': { agent: 'implement' },
        },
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
        execution: 'parallel',
        maxRounds: 1,
        steps: [
          { id: 'alpha', dependsOn: ['beta'], required: true },
          { id: 'beta', dependsOn: ['alpha', 'missing'], required: false },
          { id: 'beta', dependsOn: ['alpha'], required: false },
        ],
      },
      {
        description: 'Broken cycle',
        steps: { alpha: { agent: 'review' }, beta: { agent: 'review' } },
      },
      'review',
    );
    expect(cyclic.config).toBeUndefined();
    expect(cyclic.problems.some((p) => p.key === 'name')).toBe(true);
    expect(cyclic.problems.some((p) => p.reason.includes('Unknown prerequisite'))).toBe(true);
    expect(cyclic.problems.some((p) => p.reason.includes('cycle'))).toBe(true);
    expect(cyclic.problems.some((p) => p.reason.includes('more than once'))).toBe(true);
  });
  test('rejects missing, extra, non-runnable, and topology-changing bindings', () => {
    const graph = {
      name: 'audit',
      execution: 'sequential',
      maxRounds: 1,
      steps: [{ id: 'audit', dependsOn: [], required: true }],
    };
    const mismatch = validateWorkflowConfig(graph, {
      description: 'Audit.',
      steps: { extra: { agent: 'review' } },
    });
    expect(mismatch.problems.map((problem) => problem.key)).toEqual([
      'workflowBindings.steps.audit',
      'workflowBindings.steps.extra',
    ]);
    for (const binding of [
      { prompt: 'Only a prompt.' },
      { command: [] },
      { agent: 'review', required: false },
    ]) {
      expect(
        validateWorkflowConfig(graph, {
          description: 'Audit.',
          steps: { audit: binding },
        }).config,
      ).toBeUndefined();
    }
  });
});
