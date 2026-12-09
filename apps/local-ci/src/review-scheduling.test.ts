import { expect, spyOn, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import type { Config } from '@/config';
import type { Outcome, Target } from '@/plan';
import { createPoller } from '@/poller';

type Run = {
  sha: string;
  job: string;
  signal: AbortSignal;
  release: (state?: 'success' | 'failure') => void;
};

const at = (letter: string) => letter.repeat(40);

/**
 * PRs with agent review and validate, one CPU slot and two review slots. Each
 * job and each review blocks until the test releases it.
 */
function harness() {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'local-ci-review-scheduling-'));
  const world = { pulls: [] as Array<{ number: number; sha: string; bottom?: boolean }> };
  const runs: Array<Run> = [];
  const statuses: Array<{ sha: string; state: string; context: string; description: string }> = [];
  const waiters: Array<{ ready: () => boolean; resolve: () => void }> = [];
  const wake = () => {
    for (const waiter of waiters.filter((each) => each.ready())) {
      waiter.resolve();
    }
  };
  const blocking = (sha: string, job: string, signal: AbortSignal) =>
    new Promise<Outcome>((resolve) => {
      signal.addEventListener('abort', () => {
        resolve({ state: 'error', description: 'Cancelled by a newer commit', cancelled: true });
      });
      runs.push({
        sha,
        job,
        signal,
        release: (state = 'success') => {
          resolve({ state, description: state });
        },
      });
      wake();
    });
  const overrides = {
    readSecrets: () => ({}),
    fetchMirror: () => Promise.resolve(),
    api: (_token: string, method: string, route: string, body?: unknown) => {
      if (method === 'POST') {
        const status = body as { state: string; context: string; description: string };
        statuses.push({ sha: route.split('/').at(-1) ?? '', ...status });
        wake();
        return Promise.resolve({});
      }
      return Promise.resolve(
        world.pulls.map((pull) => ({
          number: pull.number,
          draft: false,
          user: { login: 'eggdev' },
          head: { sha: pull.sha, repo: { full_name: 'eggdev/clutch', fork: false } },
          base: pull.bottom
            ? { ref: 'trunk', repo: { default_branch: 'trunk' } }
            : { ref: 'stack', repo: { default_branch: 'trunk' } },
        })),
      );
    },
    runJob: (request: { target: Target; job: string; signal: AbortSignal }) =>
      blocking(request.target.sha, request.job, request.signal),
    runReview: (request: { target: Target; signal: AbortSignal }) =>
      blocking(request.target.sha, 'agent-review', request.signal),
  };
  const settings: Config = {
    poll_seconds: 30,
    max_jobs: 1,
    log_days: 14,
    image: 'test',
    defaults: { cpus: 1, memory: '1g', timeout_minutes: 1 },
    repos: { 'eggdev/clutch': { checks: ['agent-review', 'validate'], authors: ['eggdev'] } },
  };
  const spy = spyOn(console, 'log').mockImplementation(() => {
    wake();
  });
  const poller = createPoller(dir, overrides as never);
  poller.initializeSlots(1, 2);
  const find = (letter: string, job: string) =>
    runs.find((run) => run.sha === at(letter) && run.job === job);
  const when = (ready: () => boolean) =>
    ready()
      ? Promise.resolve()
      : new Promise<void>((resolve) => {
          waiters.push({ ready, resolve });
        });
  return {
    dir,
    world,
    runs,
    statuses,
    tick: () => poller.poll(settings, 'test'),
    idle: () => poller.idle(),
    find,
    started: (letter: string, job: string) => when(() => find(letter, job) !== undefined),
    until: when,
    final: (letter: string, job: string) =>
      when(() =>
        statuses.some(
          (each) => each.sha === at(letter) && each.context === job && each.state !== 'pending',
        ),
      ).then(() =>
        statuses.findLast(
          (each) => each.sha === at(letter) && each.context === job && each.state !== 'pending',
        ),
      ),
    jobs: () => runs.map((run) => `${run.sha[0]} ${run.job}`),
    close: () => {
      spy.mockRestore();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('agent review takes no CPU slot, and a reviewed head takes the slot before a newer one', async () => {
  const h = harness();
  try {
    h.world.pulls = [
      { number: 1, sha: at('a') },
      { number: 2, sha: at('b') },
      { number: 3, sha: at('c') },
    ];
    await h.tick();
    // Two reviews run beside the one validate, which holds the only CPU slot.
    await h.started('b', 'agent-review');
    expect(h.jobs().toSorted()).toEqual(['a agent-review', 'a validate', 'b agent-review']);
    // c's review passes first, so c's validate jumps b's, which waited longer.
    h.find('a', 'agent-review')?.release();
    await h.started('c', 'agent-review');
    h.find('c', 'agent-review')?.release();
    await h.final('c', 'agent-review');
    h.find('a', 'validate')?.release();
    await h.started('c', 'validate');
    expect(h.find('b', 'validate')).toBeUndefined();
    h.find('c', 'validate')?.release();
    await h.started('b', 'validate');
  } finally {
    h.close();
  }
});

test('the bottom of a stack takes the CPU slot before a PR above it', async () => {
  const h = harness();
  try {
    h.world.pulls = [
      { number: 1, sha: at('a') },
      { number: 2, sha: at('b') },
      { number: 3, sha: at('c'), bottom: true },
    ];
    await h.tick();
    await h.started('a', 'validate');
    h.find('a', 'validate')?.release();
    await h.started('c', 'validate');
    expect(h.find('b', 'validate')).toBeUndefined();
  } finally {
    h.close();
  }
});

test('a blocking review stops its head validate, waiting or running, and a passing rerun runs it', async () => {
  const h = harness();
  try {
    h.world.pulls = [
      { number: 1, sha: at('a') },
      { number: 2, sha: at('b') },
    ];
    await h.tick();
    await h.started('b', 'agent-review');
    // a's validate runs and b's waits. a's review blocks, so a's validate stops and b's takes the slot.
    const held = {
      state: 'error',
      description: 'Not run: the agent review of this head has blocking findings',
    };
    h.find('a', 'agent-review')?.release('failure');
    expect(await h.final('a', 'validate')).toMatchObject(held);
    expect(h.find('a', 'validate')?.signal.aborted).toBe(true);
    await h.started('b', 'validate');
    h.find('b', 'agent-review')?.release('failure');
    expect(await h.final('b', 'validate')).toMatchObject(held);
    expect(h.find('b', 'validate')?.signal.aborted).toBe(true);
    // The next poll holds them still.
    await h.idle();
    await h.tick();
    expect(h.runs).toHaveLength(4);
    // A rerun of b's review lifts the hold, so b's validate runs again beside it.
    mkdirSync(path.join(h.dir, 'rerun'), { recursive: true });
    writeFileSync(path.join(h.dir, 'rerun', '1'), 'eggdev/clutch#2 agent-review');
    await h.tick();
    const of = (job: string) => h.runs.filter((run) => run.sha === at('b') && run.job === job);
    await h.until(() => of('agent-review').length === 2 && of('validate').length === 2);
    of('agent-review')[1]?.release();
    of('validate')[1]?.release();
    await h.idle();
    expect(
      h.statuses.findLast((each) => each.sha === at('b') && each.context === 'validate'),
    ).toMatchObject({ state: 'success' });
  } finally {
    h.close();
  }
});

test('a superseded head leaves the slot queue without taking a slot', async () => {
  const h = harness();
  try {
    h.world.pulls = [
      { number: 1, sha: at('a') },
      { number: 2, sha: at('b') },
    ];
    await h.tick();
    await h.started('a', 'validate');
    h.world.pulls = [
      { number: 1, sha: at('a') },
      { number: 2, sha: at('c') },
    ];
    await h.tick();
    expect(h.find('b', 'agent-review')?.signal.aborted).toBe(true);
    h.find('a', 'validate')?.release();
    await h.started('c', 'validate');
    expect(h.find('b', 'validate')).toBeUndefined();
  } finally {
    h.close();
  }
});
