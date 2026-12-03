import { expect, test } from 'bun:test';

import { defineContract } from '@repo/sync/contract/define';
import { organizationGroup } from '@repo/sync/contract/engine-groups';
import { workflow, workflowEffectJob, workflowStateRecord } from '@repo/sync/contract/workflow';
import type { WorkflowMachine, WorkflowMachineSpec } from '@repo/sync/contract/workflow';
import { jobsNamed } from '@repo/sync/repo/jobs';
import { listWorkflowEvents } from '@repo/sync/repo/workflows';
import { runDueJobs } from '@repo/sync/runtime/job-runner.server';
import { Database } from '@repo/sync/service/database';
import { EventLog, eventLog } from '@repo/sync/service/event-log';
import { OutboxLive } from '@repo/sync/service/jobs';
import type { Outbox } from '@repo/sync/service/jobs';
import { defineWorkflowEffects, standardWorkflowRecord } from '@repo/sync/service/workflow-effects';
import {
  applyWorkflowEvent,
  readWorkflowState,
  stepWorkflowInTransaction,
} from '@repo/sync/service/workflows';
import { DatabaseTest } from '@repo/sync/testing/database';
import { IllegalWorkflowTransition } from '@repo/sync/types/illegal-workflow-transition';
import { Effect, Layer } from 'effect';

type ApprovalState = 'draft' | 'pending' | 'approved' | 'rejected';
type ApprovalEvent = 'submit' | 'approve' | 'reject';
type ApprovalEffect = 'notify-approver' | 'provision-access' | 'notify-requester';

const approvalSpec: WorkflowMachineSpec<ApprovalState, ApprovalEvent, ApprovalEffect> = {
  initial: 'draft',
  states: ['draft', 'pending', 'approved', 'rejected'],
  terminal: ['approved', 'rejected'],
  events: ['submit', 'approve', 'reject'],
  effects: ['notify-approver', 'provision-access', 'notify-requester'],
  transitions: [
    { from: 'draft', event: 'submit', to: 'pending', effects: ['notify-approver'] },
    {
      from: 'pending',
      event: 'approve',
      to: 'approved',
      effects: ['provision-access', 'notify-requester'],
    },
    { from: 'pending', event: 'reject', to: 'rejected', effects: ['notify-requester'] },
  ],
};

const approvalMachine: WorkflowMachine<ApprovalState, ApprovalEvent, ApprovalEffect> = {
  spec: () => approvalSpec,
  transition(state, event) {
    const edge = approvalSpec.transitions.find(
      (candidate) => candidate.from === state && candidate.event === event,
    );
    return edge
      ? { allowed: true, state: edge.to, effects: edge.effects }
      : { allowed: false, state, effects: [] };
  },
};

const approvalWorkflow = workflow('billing/approval', approvalMachine);
const approvalStateRecord = workflowStateRecord('ApprovalWorkflowState', approvalWorkflow, {
  groups: [organizationGroup.ofScope],
});
const approvalEffectDeclaration = workflowEffectJob(approvalWorkflow);

const billingContract = defineContract('billing', {
  records: [approvalStateRecord],
  commands: [],
  loads: [],
  jobs: [approvalEffectDeclaration],
  workflows: [approvalWorkflow],
});

function makeHarness() {
  const executed: Array<{
    readonly effect: ApprovalEffect;
    readonly instanceId: string;
    readonly version: number;
  }> = [];
  const effectJob = defineWorkflowEffects(approvalWorkflow, approvalEffectDeclaration, {
    'notify-approver': (payload) =>
      Effect.sync(() => {
        executed.push({
          effect: 'notify-approver',
          instanceId: payload.instanceId,
          version: payload.version,
        });
      }),
    'provision-access': (payload) =>
      Effect.sync(() => {
        executed.push({
          effect: 'provision-access',
          instanceId: payload.instanceId,
          version: payload.version,
        });
      }),
    'notify-requester': (payload) =>
      Effect.sync(() => {
        executed.push({
          effect: 'notify-requester',
          instanceId: payload.instanceId,
          version: payload.version,
        });
      }),
  });
  const binding = {
    workflow: approvalWorkflow,
    stateRecord: approvalStateRecord,
    effectJob,
    toRecord: standardWorkflowRecord,
  };
  const layer = Layer.mergeAll(eventLog([billingContract]), OutboxLive).pipe(
    Layer.provideMerge(DatabaseTest()),
  );
  const run = <A, E>(program: Effect.Effect<A, E, Database | EventLog | Outbox>) =>
    Effect.runPromise(program.pipe(Effect.provide(layer)));
  return { binding, effectJob, executed, run };
}

test('executes durable multi-step transitions atomically across SQLite, outbox and event log', async () => {
  const { binding, effectJob, executed, run } = makeHarness();
  const result = await run(
    Effect.gen(function* () {
      const db = yield* Database;
      const before = yield* readWorkflowState(approvalWorkflow, 'org-a', 'req-1');
      const submitted = yield* applyWorkflowEvent(binding, {
        organizationId: 'org-a',
        instanceId: 'req-1',
        eventId: 'ev-1',
        event: 'submit',
        data: { requester: 'ada' },
      });
      const approved = yield* applyWorkflowEvent(binding, {
        organizationId: 'org-a',
        instanceId: 'req-1',
        eventId: 'ev-2',
        event: 'approve',
        data: { approver: 'grace' },
      });
      const ran = yield* runDueJobs([effectJob]);
      const stored = yield* readWorkflowState(approvalWorkflow, 'org-a', 'req-1');
      const events = yield* listWorkflowEvents(db, 'org-a', approvalWorkflow.name, 'req-1');
      const jobs = yield* jobsNamed(db, effectJob.name);
      return { before, submitted, approved, ran, stored, events, jobs };
    }),
  );

  expect(result.before).toBeNull();
  expect(result.submitted.status).toBe('applied');
  expect(result.submitted.snapshot.state).toBe('pending');
  expect(result.submitted.snapshot.version).toBe(1);
  expect(result.submitted.snapshot.terminal).toBe(false);
  expect(result.approved.status).toBe('applied');
  expect(result.approved.snapshot.state).toBe('approved');
  expect(result.approved.snapshot.version).toBe(2);
  expect(result.approved.snapshot.terminal).toBe(true);
  expect(result.stored?.data).toEqual({ requester: 'ada', approver: 'grace' });
  expect(result.events.map((row) => `${row.fromState}->${row.toState}:${row.eventName}`)).toEqual([
    'draft->pending:submit',
    'pending->approved:approve',
  ]);
  expect(result.ran).toBe(3);
  expect(result.jobs.every((job) => job.status === 'done')).toBe(true);
  expect(executed).toEqual([
    { effect: 'notify-approver', instanceId: 'req-1', version: 1 },
    { effect: 'provision-access', instanceId: 'req-1', version: 2 },
    { effect: 'notify-requester', instanceId: 'req-1', version: 2 },
  ]);
});

test('replaying an already-processed workflow event is a no-op with zero duplicate side effects', async () => {
  const { binding, effectJob, executed, run } = makeHarness();
  const result = await run(
    Effect.gen(function* () {
      const db = yield* Database;
      const first = yield* applyWorkflowEvent(binding, {
        organizationId: 'org-a',
        instanceId: 'req-2',
        eventId: 'ev-submit',
        event: 'submit',
      });
      const second = yield* applyWorkflowEvent(binding, {
        organizationId: 'org-a',
        instanceId: 'req-2',
        eventId: 'ev-submit',
        event: 'submit',
      });
      const inTx = yield* db.withTransaction(
        stepWorkflowInTransaction(db, binding, {
          organizationId: 'org-a',
          instanceId: 'req-2',
          eventId: 'ev-submit',
          event: 'submit',
        }),
      );
      const ran = yield* runDueJobs([effectJob]);
      const jobs = yield* jobsNamed(db, effectJob.name);
      const events = yield* listWorkflowEvents(db, 'org-a', approvalWorkflow.name, 'req-2');
      const syncRows = yield* db`SELECT sync_id FROM sync_events WHERE organization_id = 'org-a'`;
      return { first, second, inTx, ran, jobs, events, syncCount: syncRows.length };
    }),
  );

  expect(result.first.status).toBe('applied');
  expect(result.second).toEqual({
    status: 'duplicate',
    syncId: result.first.syncId,
    snapshot: result.first.snapshot,
    effects: [],
  });
  expect(result.inTx).toEqual({
    status: 'duplicate',
    snapshot: result.first.snapshot,
    effects: [],
    changes: [],
  });
  expect(result.ran).toBe(1);
  expect(result.jobs).toHaveLength(1);
  expect(result.events).toHaveLength(1);
  expect(result.syncCount).toBe(1);
  expect(executed).toEqual([{ effect: 'notify-approver', instanceId: 'req-2', version: 1 }]);
});

test('rejects illegal transitions and terminal exits without modifying state, outbox or event log', async () => {
  const { binding, effectJob, run } = makeHarness();
  const result = await run(
    Effect.gen(function* () {
      const db = yield* Database;
      const earlyApprove = yield* Effect.flip(
        applyWorkflowEvent(binding, {
          organizationId: 'org-a',
          instanceId: 'req-3',
          eventId: 'ev-bad-1',
          event: 'approve',
        }),
      );
      const stateAfterBad = yield* readWorkflowState(approvalWorkflow, 'org-a', 'req-3');
      yield* applyWorkflowEvent(binding, {
        organizationId: 'org-a',
        instanceId: 'req-3',
        eventId: 'ev-1',
        event: 'submit',
      });
      yield* applyWorkflowEvent(binding, {
        organizationId: 'org-a',
        instanceId: 'req-3',
        eventId: 'ev-2',
        event: 'reject',
      });
      const afterTerminal = yield* Effect.flip(
        applyWorkflowEvent(binding, {
          organizationId: 'org-a',
          instanceId: 'req-3',
          eventId: 'ev-3',
          event: 'approve',
        }),
      );
      const jobs = yield* jobsNamed(db, effectJob.name);
      const stored = yield* readWorkflowState(approvalWorkflow, 'org-a', 'req-3');
      return { earlyApprove, stateAfterBad, afterTerminal, jobs, stored };
    }),
  );

  expect(result.earlyApprove).toBeInstanceOf(IllegalWorkflowTransition);
  expect(result.earlyApprove).toMatchObject({
    _tag: 'IllegalWorkflowTransition',
    workflow: 'billing/approval',
    state: 'draft',
    event: 'approve',
  });
  expect(result.stateAfterBad).toBeNull();
  expect(result.afterTerminal).toBeInstanceOf(IllegalWorkflowTransition);
  expect(result.afterTerminal).toMatchObject({
    state: 'rejected',
    event: 'approve',
  });
  expect(result.stored?.state).toBe('rejected');
  expect(result.stored?.version).toBe(2);
  expect(result.jobs).toHaveLength(2);
});

test('rolls back workflow state, event row and outbox jobs together when the transaction fails', async () => {
  const { binding, effectJob, run } = makeHarness();
  const result = await run(
    Effect.gen(function* () {
      const db = yield* Database;
      const log = yield* EventLog;
      yield* log
        .commit('org-a', 'tx-rollback', (tx) =>
          stepWorkflowInTransaction(tx, binding, {
            organizationId: 'org-a',
            instanceId: 'req-rb',
            eventId: 'ev-rb',
            event: 'submit',
          }).pipe(Effect.andThen(Effect.fail('downstream-failure'))),
        )
        .pipe(Effect.ignore);
      const stored = yield* readWorkflowState(approvalWorkflow, 'org-a', 'req-rb');
      const events = yield* listWorkflowEvents(db, 'org-a', approvalWorkflow.name, 'req-rb');
      const jobs = yield* jobsNamed(db, effectJob.name);
      const syncRows = yield* db`SELECT sync_id FROM sync_events WHERE organization_id = 'org-a'`;
      return { stored, events, jobs, syncCount: syncRows.length };
    }),
  );

  expect(result.stored).toBeNull();
  expect(result.events).toEqual([]);
  expect(result.jobs).toEqual([]);
  expect(result.syncCount).toBe(0);
});
