#!/usr/bin/env bun
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { addRepository } from '@/add';
import type { Config, RepoConfig } from '@/config';
import { loadConfig, paths, readPrivate, readSecrets } from '@/config';
import { api, readToken } from '@/github';
import type { Outcome, Pull, Target } from '@/plan';
import { distrust, pullTarget, pushTarget } from '@/plan';
import { runReview } from '@/review';
import { fetchMirror, prune, runJob, sweep } from '@/sandbox';

const runtime = { now: Date.now, api, fetchMirror, runJob, runReview, readSecrets, readPrivate };

/** The scheduler owns its state directory and job execution boundary. */
export function createPoller(stateDir = paths.state, overrides: Partial<typeof runtime> = {}) {
  const io = { ...runtime, ...overrides };
  /** One watched pull request: its head commit and the checks that ended for it. */
  type Seen = {
    sha: string;
    draft: boolean;
    done: Record<string, 'done' | 'skipped'>;
    pending?: Record<string, { outcome: Outcome; attempts: number; retryAt: number }>;
    skippedDrafts?: Record<string, Array<boolean>>;
  };

  const stateFile = path.join(stateDir, 'state.json');
  const reruns = path.join(stateDir, 'rerun');
  const seen = new Map<string, Seen>(
    existsSync(stateFile) ? Object.entries(JSON.parse(readFileSync(stateFile, 'utf-8'))) : [],
  );
  // Keep old target records readable; commit records own each job's result.
  for (const [key, record] of seen) {
    const repo = key.split('#')[0];
    if (key.includes('#')) {
      const execution = `${repo}@${record.sha}`;
      const shared = seen.get(execution) ?? { ...record, done: {} };
      shared.done = { ...shared.done, ...record.done };
      seen.set(execution, shared);
    }
  }
  for (const record of seen.values()) {
    const skipped = Object.entries(record.done).filter(([, how]) => how === 'skipped');
    for (const [job] of skipped) {
      record.skippedDrafts ??= {};
      record.skippedDrafts[job] = [record.draft];
    }
    record.done = Object.fromEntries(
      Object.entries(record.done).filter(([, how]) => how === 'done'),
    );
  }
  /** Aborts the jobs of a pull request when a newer commit replaces its head. */
  const heads = new Map<string, AbortController>();
  const running = new Set<string>();
  const tasks = new Set<Promise<void>>();
  const waiting: Array<(at: number) => void> = [];
  const said = new Set<string>();
  const free: Array<number> = [];

  let saving = Promise.resolve();
  async function save() {
    const prior = saving;
    const next = (async () => {
      try {
        await prior;
      } catch (error) {
        console.log(`The previous state save failed: ${String(error)}`);
      }
      await mkdir(stateDir, { recursive: true });
      await writeFile(`${stateFile}.tmp`, JSON.stringify(Object.fromEntries(seen), null, 2));
      await rename(`${stateFile}.tmp`, stateFile);
    })();
    saving = next;
    await next;
  }

  /** Waits for one of the `max_jobs` slots and gives its number. */
  function slot() {
    const at = free.pop();
    return at === undefined
      ? new Promise<number>((resolve) => {
          waiting.push(resolve);
        })
      : at;
  }

  async function deliver(token: string, repo: string, sha: string, job: string, record: Seen) {
    const pending = record.pending?.[job];
    if (!pending || pending.retryAt > io.now()) {
      return;
    }
    try {
      await io.api(token, 'POST', `/repos/${repo}/statuses/${sha}`, {
        state: pending.outcome.state,
        description: pending.outcome.description,
        context: job,
      });
      delete record.pending?.[job];
    } catch (error) {
      pending.attempts += 1;
      pending.retryAt = io.now() + Math.min(300_000, 1000 * 2 ** Math.min(pending.attempts, 9));
      console.log(`${repo}@${sha} ${job}: status delivery will retry: ${String(error)}`);
    }
    await save();
  }

  function remember(record: Seen, result: Outcome, job: string, draft: boolean) {
    if (result.cancelled) {
      return;
    }
    record.pending ??= {};
    record.pending[job] = { outcome: result, attempts: 0, retryAt: 0 };
    if (result.state === 'error' && !result.terminal) {
      return;
    }
    if (result.skipped) {
      record.skippedDrafts ??= {};
      record.skippedDrafts[job] = [...new Set([...(record.skippedDrafts[job] ?? []), draft])];
    } else {
      record.done[job] = 'done';
    }
  }

  async function retryStatuses(token: string) {
    for (const [execution, record] of seen) {
      if (!execution.includes('@')) {
        continue;
      }
      const repo = execution.split('@')[0] ?? '';
      for (const job of Object.keys(record.pending ?? {})) {
        await deliver(token, repo, record.sha, job, record);
      }
    }
  }

  async function runCheck(
    config: Config,
    token: string,
    repo: string,
    target: Target,
    job: string,
  ) {
    const { key, sha } = target;
    const execution = `${repo}@${sha}`;
    const signal = heads.get(execution)?.signal ?? AbortSignal.abort();
    const rc: RepoConfig = config.repos[repo] ?? { checks: [], authors: [] };
    const logFile = path.join(stateDir, 'logs', repo.replace('/', '__'), sha, `${job}.log`);
    async function post(state: Outcome['state'] | 'pending', description: string) {
      const status = { state, description, context: job };
      try {
        await io.api(token, 'POST', `/repos/${repo}/statuses/${sha}`, status);
      } catch (error) {
        console.log(`${key} ${job}: the status ${state} was not posted: ${String(error)}`);
      }
    }
    running.add(`${execution}/${job}`);
    await post('pending', 'Waiting for a local CI slot');
    const at = await slot();
    const limits = { ...config.defaults, ...rc.limits?.[job] };
    // Each slot owns its cores, so a job sees a machine of that size and no job takes another's.
    const width = Math.floor(os.availableParallelism() / config.max_jobs);
    let result: Outcome;
    try {
      if (job === 'agent-review') {
        await post('pending', 'Running agent review on the host');
        result = await io.runReview({
          repo,
          target,
          token,
          config: rc.agent_review ?? {},
          signal,
          logFile,
        });
      } else {
        result = await io.runJob({
          repo,
          target,
          job,
          limits,
          cpuset: `${at * width}-${at * width + Math.min(limits.cpus, width) - 1}`,
          overrides: config.action_overrides ?? {},
          image: config.image,
          cacheMode: rc.cache_mode ?? config.cache_mode ?? 'read-write',
          token: config.job_token_file ? io.readPrivate(config.job_token_file).trim() : token,
          secrets: io.readSecrets(repo),
          ...(rc.op_environment === undefined ? {} : { environment: rc.op_environment }),
          vars: rc.vars ?? {},
          logFile,
          signal,
          onStart: () => post('pending', 'Running on local CI'),
        });
      }
    } catch (error) {
      console.log(`${key} ${job}: ${String(error)}`);
      result = { state: 'error', description: 'Local CI could not run the job. Read its log.' };
    }
    const wake = waiting.shift() ?? ((slotNumber: number) => free.push(slotNumber));
    wake(at);
    const record = seen.get(execution);
    if (record) {
      remember(record, result, job, target.draft);
      await save();
      await deliver(token, repo, sha, job, record);
    }
    console.log(`${key} ${sha.slice(0, 8)} ${job}: ${result.state}: ${result.description}`);
    running.delete(`${execution}/${job}`);
  }

  /** `local-ci rerun` leaves one file for each request. The service forgets those results. */
  async function takeReruns() {
    for (const name of existsSync(reruns) ? readdirSync(reruns) : []) {
      const [key = '', job] = readFileSync(path.join(reruns, name), 'utf-8').trim().split(' ');
      const record = seen.get(key);
      if (record) {
        const kept = Object.entries(record.done).filter(([done]) => job && job !== done);
        for (const other of seen.values()) {
          if (other.sha === record.sha) {
            other.done = Object.fromEntries(kept);
            other.pending = Object.fromEntries(
              Object.entries(other.pending ?? {}).filter(([done]) => job && job !== done),
            );
            other.skippedDrafts = Object.fromEntries(
              Object.entries(other.skippedDrafts ?? {}).filter(([done]) => job && job !== done),
            );
          }
        }
      }
      await rm(path.join(reruns, name));
    }
  }

  async function forget(task: Promise<void>) {
    try {
      await task;
    } catch (error) {
      console.log(`Local CI check failed: ${String(error)}`);
    } finally {
      tasks.delete(task);
    }
  }

  function shouldRun(record: Seen, target: Target, execution: string, job: string) {
    return (
      !record.done[job] &&
      !record.pending?.[job] &&
      !record.skippedDrafts?.[job]?.includes(target.draft) &&
      !running.has(`${execution}/${job}`)
    );
  }

  async function poll(config: Config, token: string) {
    await takeReruns();
    await retryStatuses(token);
    const live = new Set<string>();
    for (const [repo, rc] of Object.entries(config.repos)) {
      const pulls = (await io.api(
        token,
        'GET',
        `/repos/${repo}/pulls?state=open&per_page=100`,
      )) as Array<Pull>;
      const targets: Array<{ target: Target; checks: Array<string> }> = [];
      let fetched = false;
      const schedule = async (target: Target, checks: Array<string>) => {
        const { key } = target;
        const execution = `${repo}@${target.sha}`;
        const record = seen.get(execution) ?? { sha: target.sha, draft: target.draft, done: {} };
        seen.set(execution, record);
        seen.set(key, record);
        if (!heads.has(execution)) {
          heads.set(execution, new AbortController());
        }
        const todo = checks.filter((job) => shouldRun(record, target, execution, job));
        if (todo.length > 0 && !fetched) {
          await io.fetchMirror(repo, token);
          fetched = true;
        }
        if (todo.length > 0) {
          console.log(`${key} ${target.sha} ${target.event}: queued ${todo.join(', ')}`);
        }
        for (const job of todo) {
          const task = runCheck(config, token, repo, target, job);
          tasks.add(task);
          void forget(task);
        }
      };
      for (const pull of pulls) {
        const key = `${repo}#${pull.number}`;
        const why = distrust(repo, pull, rc.authors);
        if (why) {
          if (!said.has(`${key} ${why}`)) {
            said.add(`${key} ${why}`);
            console.log(`${key}: not run, because ${why}.`);
          }
          continue;
        }
        targets.push({ target: pullTarget(repo, pull), checks: rc.checks });
      }
      if (rc.main) {
        const repository = (await io.api(token, 'GET', `/repos/${repo}`)) as {
          default_branch: string;
          [key: string]: unknown;
        };
        const branch = encodeURIComponent(repository.default_branch);
        const commit = (await io.api(token, 'GET', `/repos/${repo}/commits/${branch}`)) as {
          sha: string;
        };
        targets.push({ target: pushTarget(repo, repository, commit.sha), checks: rc.main.checks });
      }

      const active = new Set(targets.map(({ target }) => `${repo}@${target.sha}`));
      for (const execution of active) {
        live.add(execution);
      }
      for (const [execution, controller] of heads) {
        if (execution.startsWith(`${repo}@`) && !active.has(execution)) {
          controller.abort();
          heads.delete(execution);
        }
      }
      for (const { target, checks } of targets) {
        await schedule(target, checks);
      }
      for (const key of seen.keys()) {
        if (key.startsWith(`${repo}#`) && !targets.some(({ target }) => key === target.key)) {
          seen.delete(key);
        }
      }
    }
    for (const [key, record] of seen) {
      if (
        key.includes('@') &&
        !live.has(key) &&
        Object.keys(record.pending ?? {}).length === 0 &&
        ![...running].some((job) => job.startsWith(`${key}/`))
      ) {
        seen.delete(key);
      }
    }
    await save();
  }

  function initializeSlots(count: number) {
    free.push(...Array.from({ length: count }, (_, at) => at));
  }

  async function idle() {
    await Promise.all(tasks);
    tasks.clear();
  }
  return { poll, initializeSlots, idle };
}

async function serve() {
  const config = loadConfig();
  const { poll, initializeSlots } = createPoller();
  initializeSlots(config.max_jobs);
  await sweep();
  console.log(
    `local-ci watches ${Object.keys(config.repos).join(', ')} with ${config.max_jobs} job slots.`,
  );
  for (;;) {
    try {
      await poll(config, readToken());
      await prune(config.log_days);
    } catch (error) {
      console.log(`The poll failed: ${String(error)}`);
    }
    await Bun.sleep(config.poll_seconds * 1000);
  }
}

const [command, key, job] = process.argv.slice(2);
if (import.meta.main && command === 'serve') {
  await serve();
} else if (import.meta.main && command === 'add' && key) {
  console.log(addRepository(key));
  console.log('Reload configuration: systemctl --user restart local-ci');
} else if (import.meta.main && command === 'rerun' && key) {
  const reruns = path.join(paths.state, 'rerun');
  await mkdir(reruns, { recursive: true });
  await writeFile(path.join(reruns, `${Date.now()}`), [key, job].filter(Boolean).join(' '));
  console.log(`The service runs ${job ?? 'each check'} of ${key} again at its next poll.`);
} else if (import.meta.main) {
  console.log(
    'Usage: local-ci add <owner>/<repo> | local-ci serve | local-ci rerun <owner>/<repo>#<number|main> [job]',
  );
  process.exitCode = 1;
}
