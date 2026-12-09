import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { rename, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import type { Config, RepoConfig } from '@/config';
import { paths, readPrivate, readSecrets } from '@/config';
import { api } from '@/github';
import type { Outcome, Pull, Target } from '@/plan';
import { distrust, pullTarget, pushTarget } from '@/plan';
import type { TestRequest } from '@/requests';
import { acceptedSuffix, isAncestor, readTestRequests } from '@/requests';
import { runReview } from '@/review';
import { fetchMirror, runJob } from '@/sandbox';
import type { Seen } from '@/store';
import { createStore } from '@/store';

const runtime = {
  now: Date.now,
  api,
  fetchMirror,
  isAncestor,
  runJob,
  runReview,
  readSecrets,
  readPrivate,
};

type Repository = { default_branch: string; [key: string]: unknown };

/** Hands a free slot to one waiting job. */
type Wake = (at: number) => void;

/** A target of one poll, with the jobs to run there. */
type Planned = { target: Target; checks: Array<string>; kind: 'pull' | 'main' | 'test' };

/** The scheduler owns its state directory and job execution boundary. */
export function createPoller(stateDir = paths.state, overrides: Partial<typeof runtime> = {}) {
  const io = { ...runtime, ...overrides };
  const { seen, save, deliver, remember, retryStatuses } = createStore(stateDir, io);
  const reruns = path.join(stateDir, 'rerun');
  const tests = path.join(stateDir, 'test');
  /** Aborts the jobs of a pull request when a newer commit replaces its head. */
  const heads = new Map<string, AbortController>();
  const running = new Set<string>();
  const tasks = new Set<Promise<void>>();
  /** Waiting jobs by rank: test requests (bisects), the main run Sprig verifies, then PRs. */
  const waiting = { test: [] as Array<Wake>, main: [] as Array<Wake>, pull: [] as Array<Wake> };
  const said = new Set<string>();
  const free: Array<number> = [];
  /** The default-branch commit that this process started each repository's main run on. */
  const startedMain = new Map<string, string>();
  /** The newer default-branch tips that waited while a repository's main run was in flight. */
  const held = new Map<string, Set<string>>();
  /** Test requests that passed their checks, by file name. Each file stays until its run ends. */
  const accepted = new Map<string, TestRequest>();

  const busy = (execution: string) => [...running].some((job) => job.startsWith(`${execution}/`));

  /** Waits for one of the `max_jobs` slots and gives its number. */
  function slot(kind: Planned['kind']) {
    const at = free.pop();
    return at === undefined
      ? new Promise<number>((resolve) => {
          waiting[kind].push(resolve);
        })
      : at;
  }

  async function runCheck(
    config: Config,
    token: string,
    repo: string,
    target: Target,
    job: string,
    kind: Planned['kind'],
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
    const at = await slot(kind);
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
    const next = [waiting.test, waiting.main, waiting.pull].find((each) => each.length > 0);
    (next?.shift() ?? ((slotNumber: number) => free.push(slotNumber)))(at);
    const record = seen.get(execution);
    if (record) {
      remember(record, result, job, target.draft);
      await save();
      await deliver(token, repo, sha, job, record);
    }
    console.log(`${key} ${sha.slice(0, 8)} ${job}: ${result.state}: ${result.description}`);
    running.delete(`${execution}/${job}`);
  }

  /** Forgets the results of `jobs` (all when null) at `sha`; a running job keeps going. */
  function forgetResults(sha: string, jobs: ReadonlyArray<string> | null) {
    const keep = ([job]: [string, unknown]) =>
      (jobs !== null && !jobs.includes(job)) ||
      [...running].some((each) => each.endsWith(`@${sha}/${job}`));
    for (const record of [...seen.values()].filter((each) => each.sha === sha)) {
      record.done = Object.fromEntries(Object.entries(record.done).filter(keep));
      record.pending = Object.fromEntries(Object.entries(record.pending ?? {}).filter(keep));
      record.skippedDrafts = Object.fromEntries(
        Object.entries(record.skippedDrafts ?? {}).filter(keep),
      );
    }
  }

  /** `local-ci rerun` leaves one file for each request. The service forgets those results. */
  async function takeReruns() {
    for (const name of existsSync(reruns) ? readdirSync(reruns) : []) {
      const [key = '', job] = readFileSync(path.join(reruns, name), 'utf-8').trim().split(' ');
      const record = seen.get(key);
      if (record) {
        forgetResults(record.sha, job ? [job] : null);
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

  /** Whether any of `checks` at the target's commit has yet to run or is running now. */
  function unfinished(repo: string, target: Target, checks: ReadonlyArray<string>) {
    const execution = `${repo}@${target.sha}`;
    const record = seen.get(execution);
    return (
      busy(execution) ||
      record === undefined ||
      checks.some((job) => shouldRun(record, target, execution, job))
    );
  }

  /**
   * The default-branch target of one poll. While a main run is in flight, a newer
   * tip waits; when the run ends, the newest tip at that poll starts and the tips
   * that waited are skipped. A main run that a restart interrupted ends first.
   */
  function mainTarget(repo: string, repository: Repository, tip: string, checks: Array<string>) {
    const newest = pushTarget(repo, repository, tip);
    const current = seen.get(`${repo}#main`)?.sha;
    if (current === undefined || current === tip) {
      held.delete(repo);
      return { target: newest, checks, kind: 'main' as const };
    }
    const prior = pushTarget(repo, repository, current);
    const execution = `${repo}@${current}`;
    if (busy(execution)) {
      const waited = held.get(repo) ?? new Set<string>();
      held.set(repo, waited);
      if (!waited.has(tip)) {
        waited.add(tip);
        console.log(
          `${repo}#main ${tip.slice(0, 8)}: coalesced, because the main run of ${current.slice(0, 8)} is in flight.`,
        );
      }
      return { target: prior, checks: [], kind: 'main' as const };
    }
    if (startedMain.get(repo) !== current && unfinished(repo, prior, checks)) {
      console.log(
        `${repo}#main ${current.slice(0, 8)}: resumes the main run that a restart interrupted, before ${tip.slice(0, 8)}.`,
      );
      return { target: prior, checks, kind: 'main' as const };
    }
    const skipped = [...(held.get(repo) ?? [])].filter((sha) => sha !== tip);
    held.delete(repo);
    if (skipped.length > 0) {
      console.log(
        `${repo}#main ${tip.slice(0, 8)}: newest tip after ${current.slice(0, 8)}; skipped ${skipped.map((sha) => sha.slice(0, 8)).join(', ')}.`,
      );
    }
    return { target: newest, checks, kind: 'main' as const };
  }

  /**
   * Ends the finished test requests of one repository, accepts its new ones when
   * the commit is in the default branch's history, and gives a target for each one.
   */
  async function testTargets(
    repo: string,
    repository: Repository,
    fresh: Array<TestRequest>,
    fetchOnce: () => Promise<void>,
  ) {
    const target = (request: TestRequest) => ({
      ...pushTarget(repo, repository, request.sha),
      key: `${repo}#test-${request.sha.slice(0, 8)}`,
    });
    for (const [file, request] of accepted) {
      if (request.repo === repo && !unfinished(repo, target(request), request.jobs)) {
        console.log(`${repo} ${request.sha}: test request finished ${request.jobs.join(', ')}`);
        accepted.delete(file);
        await rm(path.join(tests, file), { force: true });
      }
    }
    for (const request of fresh.filter((each) => each.repo === repo)) {
      await fetchOnce();
      if (!(await io.isAncestor(repo, request.sha, repository.default_branch))) {
        console.log(
          `${repo} ${request.sha}: test request refused, because the commit is not in the history of ${repository.default_branch}.`,
        );
        await rm(path.join(tests, request.file), { force: true });
        continue;
      }
      // A new request runs its jobs again where a result exists (a flake rerun);
      // `acceptedSuffix` then lets a restart resume it without a repeat.
      let accept = request;
      if (!request.file.endsWith(acceptedSuffix)) {
        forgetResults(request.sha, request.jobs);
        const file = `${request.file}${acceptedSuffix}`;
        await rename(path.join(tests, request.file), path.join(tests, file));
        accept = { ...request, file };
      }
      accepted.set(accept.file, accept);
      console.log(`${repo} ${request.sha}: test request queued for ${request.jobs.join(', ')}`);
    }
    return [...accepted.values()]
      .filter((request) => request.repo === repo)
      .map((request) => ({ target: target(request), checks: request.jobs, kind: 'test' as const }));
  }

  /** Whether a pull request may run. One that may not is logged once, with why. */
  function trusted(repo: string, pull: Pull, authors: ReadonlyArray<string>) {
    const why = distrust(repo, pull, authors);
    const note = `${repo}#${pull.number}: not run, because ${why}.`;
    if (why && !said.has(note)) {
      console.log(note);
    }
    return said.add(note) && why === null;
  }

  async function poll(config: Config, token: string) {
    await takeReruns();
    const fresh = await readTestRequests(tests, config, accepted);
    await retryStatuses(token);
    const live = new Set<string>();
    for (const [repo, rc] of Object.entries(config.repos)) {
      const pulls = (await io.api(
        token,
        'GET',
        `/repos/${repo}/pulls?state=open&per_page=100`,
      )) as Array<Pull>;
      const targets: Array<Planned> = [];
      let fetched = false;
      const fetchOnce = async () => {
        if (!fetched) {
          await io.fetchMirror(repo, token);
          fetched = true;
        }
      };
      const schedule = async ({ target, checks, kind }: Planned) => {
        const { key } = target;
        const execution = `${repo}@${target.sha}`;
        const record = seen.get(execution) ?? { sha: target.sha, draft: target.draft, done: {} };
        seen.set(execution, record);
        seen.set(key, record);
        if (!heads.has(execution)) {
          heads.set(execution, new AbortController());
        }
        if (kind === 'main') {
          startedMain.set(repo, target.sha);
        }
        const todo = checks.filter((job) => shouldRun(record, target, execution, job));
        if (todo.length > 0) {
          await fetchOnce();
          console.log(
            kind === 'test'
              ? `${repo} ${target.sha}: test request started ${todo.join(', ')}`
              : `${key} ${target.sha} ${target.event}: queued ${todo.join(', ')}`,
          );
        }
        for (const job of todo) {
          const task = runCheck(config, token, repo, target, job, kind);
          tasks.add(task);
          void forget(task);
        }
      };
      for (const pull of pulls.filter((each) => trusted(repo, each, rc.authors))) {
        targets.push({ target: pullTarget(repo, pull), checks: rc.checks, kind: 'pull' });
      }
      if (rc.main) {
        const repository = (await io.api(token, 'GET', `/repos/${repo}`)) as Repository;
        // Test requests go first, so their jobs queue ahead of a new main run's.
        targets.unshift(...(await testTargets(repo, repository, fresh, fetchOnce)));
        if (rc.main.push !== false) {
          const branch = encodeURIComponent(repository.default_branch);
          const tip = await io.api(token, 'GET', `/repos/${repo}/commits/${branch}`);
          targets.push(mainTarget(repo, repository, (tip as { sha: string }).sha, rc.main.checks));
        }
      }
      const active = new Set(targets.map(({ target }) => `${repo}@${target.sha}`));
      for (const execution of active) {
        live.add(execution);
      }
      // The main run in flight and each accepted test request stay targets until
      // their jobs end, so only a superseded pull request head is aborted here.
      for (const [execution, controller] of heads) {
        if (execution.startsWith(`${repo}@`) && !active.has(execution)) {
          controller.abort();
          heads.delete(execution);
        }
      }
      for (const planned of targets) {
        await schedule(planned);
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
        !busy(key)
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
