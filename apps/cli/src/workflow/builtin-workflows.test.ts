import { describe, expect, test } from 'bun:test';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { Effect } from 'effect';

import { loadWorkflowByName } from '@/workflow/discover';
import { runWorkflow } from '@/workflow/runner';

const factoryRoot = path.resolve(import.meta.dir, '../../../../factory');

type PlanModule = {
  readonly initialPlanState: (maxRounds: number) => {
    readonly status: string;
    readonly scope: string;
    readonly prototype: string;
    readonly finalizeSpec: string;
  };
  readonly isPlanComplete: (state: unknown) => boolean;
  readonly transitionPlan: (
    state: unknown,
    step: 'scope' | 'prototype' | 'finalize-spec',
    outcome: 'pass' | 'fail' | 'cancel',
  ) => {
    readonly status: string;
    readonly scope: string;
    readonly prototype: string;
    readonly finalizeSpec: string;
  };
};

type ImplementModule = {
  readonly initialImplementState: (maxRounds: number) => {
    readonly status: string;
    readonly revision: number;
    readonly round: number;
    readonly general: string;
    readonly simplify: string;
    readonly prepForProd: string;
  };
  readonly transitionImplement: (
    state: unknown,
    step: 'general' | 'simplify' | 'prep-for-prod',
    outcome: 'pass' | 'fail' | 'cancel',
  ) => {
    readonly status: string;
    readonly revision: number;
    readonly round: number;
    readonly general: string;
    readonly simplify: string;
    readonly prepForProd: string;
  };
};

type ReviewModule = {
  readonly initialReviewState: (maxRounds: number) => {
    readonly status: string;
    readonly revision: number;
    readonly round: number;
    readonly council: string;
    readonly security: string;
    readonly verify: string;
  };
  readonly transitionReview: (
    state: unknown,
    step: 'council' | 'security' | 'verify',
    outcome: 'pass' | 'fail' | 'cancel',
  ) => {
    readonly status: string;
    readonly revision: number;
    readonly round: number;
    readonly council: string;
    readonly security: string;
    readonly verify: string;
  };
};

async function importMachine<T>(name: string): Promise<T> {
  const file = path.join(factoryRoot, 'workflows', `${name}.machine.ts`);
  return (await import(pathToFileURL(file).href)) as T;
}

describe('built-in verified factory workflows', () => {
  test('plan allows optional prototype ambiguity and requires scope + finalize-spec', async () => {
    const { initialPlanState, isPlanComplete, transitionPlan } =
      await importMachine<PlanModule>('plan');
    let state = initialPlanState(2);
    state = transitionPlan(state, 'finalize-spec', 'pass');
    expect(state.finalizeSpec).toBe('pending');
    expect(isPlanComplete(state)).toBe(false);

    state = transitionPlan(state, 'scope', 'pass');
    state = transitionPlan(state, 'finalize-spec', 'pass');
    expect(state.status).toBe('passed');
    expect(state.prototype).toBe('pending');
    expect(isPlanComplete(state)).toBe(true);

    const def = await loadWorkflowByName(factoryRoot, 'plan');
    const executed: Array<string> = [];
    const result = await Effect.runPromise(
      runWorkflow({
        definition: def,
        execution: 'sequential',
        root: path.resolve(factoryRoot, '..'),
        handlers: {
          scope: () =>
            Effect.sync(() => {
              executed.push('scope');
              return { outcome: 'pass' };
            }),
          prototype: () =>
            Effect.sync(() => {
              executed.push('prototype');
              return { outcome: 'pass' };
            }),
          'finalize-spec': () =>
            Effect.sync(() => {
              executed.push('finalize-spec');
              return { outcome: 'pass' };
            }),
        },
      }),
    );
    expect(result.status).toBe('passed');
    expect(executed).toEqual(['scope', 'finalize-spec']);
  });

  test('implement enforces general -> simplify -> prep-for-prod order and resets on rework', async () => {
    const { initialImplementState, transitionImplement } =
      await importMachine<ImplementModule>('implement');
    let state = initialImplementState(2);
    state = transitionImplement(state, 'simplify', 'pass');
    expect(state.simplify).toBe('pending');
    state = transitionImplement(state, 'general', 'pass');
    state = transitionImplement(state, 'prep-for-prod', 'pass');
    expect(state.prepForProd).toBe('pending');
    state = transitionImplement(state, 'simplify', 'pass');
    state = transitionImplement(state, 'prep-for-prod', 'fail');
    expect(state.status).toBe('running');
    expect(state.round).toBe(2);
    expect(state.revision).toBe(2);
    expect(state.general).toBe('pending');
    expect(state.simplify).toBe('pending');
    expect(state.prepForProd).toBe('pending');

    const def = await loadWorkflowByName(factoryRoot, 'implement');
    const order: Array<string> = [];
    const result = await Effect.runPromise(
      runWorkflow({
        definition: def,
        root: path.resolve(factoryRoot, '..'),
        handlers: {
          general: () =>
            Effect.sync(() => {
              order.push('general');
              return { outcome: 'pass' };
            }),
          simplify: () =>
            Effect.sync(() => {
              order.push('simplify');
              return { outcome: 'pass' };
            }),
          'prep-for-prod': () =>
            Effect.sync(() => {
              order.push('prep-for-prod');
              return { outcome: 'pass' };
            }),
        },
      }),
    );
    expect(result.status).toBe('passed');
    expect(order).toEqual(['general', 'simplify', 'prep-for-prod']);
  });

  test('review requires council + security + verify on the same revision and resets on rework', async () => {
    const { initialReviewState, transitionReview } = await importMachine<ReviewModule>('review');
    let state = initialReviewState(2);
    state = transitionReview(state, 'council', 'pass');
    state = transitionReview(state, 'security', 'pass');
    expect(state.status).toBe('running');

    state = transitionReview(state, 'verify', 'fail');
    expect(state.status).toBe('running');
    expect(state.round).toBe(2);
    expect(state.revision).toBe(2);
    expect(state.council).toBe('pending');
    expect(state.security).toBe('pending');
    expect(state.verify).toBe('pending');

    state = transitionReview(state, 'council', 'pass');
    state = transitionReview(state, 'security', 'pass');
    state = transitionReview(state, 'verify', 'pass');
    expect(state.status).toBe('passed');

    const def = await loadWorkflowByName(factoryRoot, 'review');
    const seqOrder: Array<string> = [];
    const seqResult = await Effect.runPromise(
      runWorkflow({
        definition: def,
        execution: 'sequential',
        root: path.resolve(factoryRoot, '..'),
        handlers: {
          council: () =>
            Effect.sync(() => {
              seqOrder.push('council');
              return { outcome: 'pass' };
            }),
          security: () =>
            Effect.sync(() => {
              seqOrder.push('security');
              return { outcome: 'pass' };
            }),
          verify: () =>
            Effect.sync(() => {
              seqOrder.push('verify');
              return { outcome: 'pass' };
            }),
        },
      }),
    );
    expect(seqResult.status).toBe('passed');
    expect(seqOrder).toEqual(['council', 'security', 'verify']);

    const failedResult = await Effect.runPromise(
      runWorkflow({
        definition: def,
        root: path.resolve(factoryRoot, '..'),
        handlers: {
          council: () => Effect.succeed({ outcome: 'pass' }),
          security: () => Effect.succeed({ outcome: 'fail' }),
          verify: () => Effect.succeed({ outcome: 'pass' }),
        },
      }),
    );
    expect(failedResult.status).toBe('failed');
    expect(failedResult.round).toBe(def.maxRounds);
  });
});
