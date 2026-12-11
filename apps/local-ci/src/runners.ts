import { existsSync, readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { parse } from 'yaml';

import * as Config from '@/config';
import * as Github from '@/github';
import * as SandboxOptions from '@/sandbox-options';

export type RunnerRepoConfig = {
  image: string;
  labels: string[];
  cpus?: number;
  memory?: string;
  shm_size?: string;
  sticky_caches?: boolean;
};

export type RunnersConfig = {
  poll_seconds: number;
  max_slots: number;
  docker_network?: string;
  nx_cache_url?: string;
  nx_cache_token_file?: string;
  cache_base?: string;
  defaults: { cpus: number; memory: string; shm_size: string };
  repos: globalThis.Record<string, RunnerRepoConfig>;
};

type WorkflowRun = { id: number; event: string; status: string; created_at?: string };
type WorkflowJob = { id: number; status: string; labels: string[]; created_at?: string };
type FetchResult = { status: number; etag?: string | null | undefined; data?: unknown };
type QueuedJob = {
  repo: string;
  rc: RunnerRepoConfig;
  job: WorkflowJob;
  tier: number;
  createdAt: string;
};

export type RunnersIo = {
  fetchJson: (token: string, route: string, etag?: string) => Promise<FetchResult>;
  postJson: (token: string, route: string, body?: unknown) => Promise<unknown>;
  del: (token: string, route: string) => Promise<void>;
  spawnRunner: (
    args: string[],
    stdin: string,
    extraEnv: globalThis.Record<string, string>,
  ) => Promise<number>;
  readPrivate: (file: string) => string;
  mkdir: (dir: string) => Promise<unknown>;
  exists: (file: string) => boolean;
  now: () => number;
  hostname: () => string;
};

async function quiet<T>(work: Promise<T>): Promise<T | null> {
  try {
    return await work;
  } catch {
    return null;
  }
}

async function githubFetch(
  token: string,
  method: string,
  route: string,
  body?: unknown,
  etag?: string,
): Promise<FetchResult> {
  const response = await fetch(`https://api.github.com${route}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      ...(etag ? { 'if-none-match': etag } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(30_000),
  });
  if (response.status === 304) {
    return { status: 304, etag: response.headers.get('etag') ?? etag };
  }
  if (!response.ok && response.status !== 204) {
    throw new Error(`GitHub answered ${response.status} to ${method} ${route}`);
  }
  return {
    status: response.status,
    etag: response.headers.get('etag'),
    ...(response.status === 204 ? {} : { data: await response.json() }),
  };
}

async function liveSpawnRunner(
  args: string[],
  stdin: string,
  extraEnv: globalThis.Record<string, string>,
) {
  const proc = Bun.spawn(['docker', ...args], {
    stdin: new Blob([stdin]),
    stdout: 'ignore',
    stderr: 'pipe',
    env: { ...process.env, ...extraEnv },
  });
  const [err, code] = await Promise.all([new Response(proc.stderr).text(), proc.exited]);
  if (code !== 0) {
    console.error(`runner ${args[3] ?? ''} exited ${code}: ${err.slice(-300).trim()}`);
  }
  return code;
}

const defaultIo: RunnersIo = {
  fetchJson: (token, route, etag) => githubFetch(token, 'GET', route, undefined, etag),
  postJson: async (token, route, body) => {
    const res = await githubFetch(token, 'POST', route, body);
    return res.data;
  },
  del: async (token, route) => {
    await githubFetch(token, 'DELETE', route);
  },
  spawnRunner: liveSpawnRunner,
  readPrivate: Config.readPrivate,
  mkdir: (dir) => mkdir(dir, { recursive: true }),
  exists: existsSync,
  now: Date.now,
  hostname: () => os.hostname().split('.')[0] ?? 'spark',
};

function loadRunnersConfig(file = path.join(Config.paths.config, 'runners.yaml')): RunnersConfig {
  const raw = parse(readFileSync(file, 'utf-8')) as Partial<RunnersConfig>;
  return {
    poll_seconds: raw.poll_seconds ?? 10,
    max_slots: raw.max_slots ?? 6,
    defaults: raw.defaults ?? { cpus: 4, memory: '12g', shm_size: '2g' },
    repos: raw.repos ?? {},
    ...(raw.docker_network ? { docker_network: raw.docker_network } : {}),
    ...(raw.nx_cache_url ? { nx_cache_url: raw.nx_cache_url } : {}),
    ...(raw.nx_cache_token_file ? { nx_cache_token_file: raw.nx_cache_token_file } : {}),
    ...(raw.cache_base ? { cache_base: raw.cache_base } : {}),
  };
}

/** Builds `docker run` flags without secrets; caller supplies secret values in env. */
function buildRunnerArgs(
  name: string,
  repo: string,
  rc: RunnerRepoConfig,
  config: RunnersConfig,
  opts: { hasNxToken: boolean; hasMirror: boolean },
) {
  const cpus = rc.cpus ?? config.defaults.cpus;
  const mem = rc.memory ?? config.defaults.memory;
  const shm = rc.shm_size ?? config.defaults.shm_size;
  const cacheBase = config.cache_base ?? Config.paths.cache;
  const args = [
    ...`run --rm -i --name ${name} --label spark-ci=1 --privileged`.split(' '),
    ...`--cpus ${cpus} --memory ${mem} --memory-swap ${mem} --shm-size ${shm}`.split(' '),
    '--mount',
    'type=volume,dst=/var/lib/docker',
  ];
  if (config.docker_network) {
    args.push('--network', config.docker_network);
  }
  const hostDirs: string[] = [];
  if (rc.sticky_caches ?? true) {
    const root = SandboxOptions.stickyRoot(repo, cacheBase);
    const slots = config.nx_cache_url
      ? SandboxOptions.stickyCaches.filter((s) => s.key !== 'nx')
      : SandboxOptions.stickyCaches;
    for (const s of slots) {
      const hostDir = path.join(root, s.key);
      hostDirs.push(hostDir);
      args.push(
        '--mount',
        `type=bind,src=${hostDir},dst=${s.containerPath}`,
        '-e',
        `${s.env}=${s.containerPath}`,
      );
    }
  }
  if (opts.hasMirror) {
    const mirror = path.join(cacheBase, 'mirrors', `${repo}.git`);
    const dst = `/home/runner/.cache/git-mirrors/${repo.replace('/', '__')}.git`;
    args.push('--mount', `type=bind,src=${mirror},dst=${dst},readonly`);
  }
  if (config.nx_cache_url) {
    args.push('-e', `NX_SELF_HOSTED_REMOTE_CACHE_SERVER=${config.nx_cache_url}`);
    if (opts.hasNxToken) {
      args.push('-e', 'NX_SELF_HOSTED_REMOTE_CACHE_ACCESS_TOKEN');
    }
  }
  args.push(rc.image);
  return { args, hostDirs };
}

export function createRunnerPool(overrides: Partial<RunnersIo> = {}) {
  const io: RunnersIo = { ...defaultIo, ...overrides };
  const etags = new Map<string, string>();
  const cached = new Map<string, unknown[]>();
  const activeSlots = new Map<number, { repo: string; done: Promise<void> }>();
  const lastCleanup = new Map<string, number>();

  const activeForRepo = (repo: string) =>
    [...activeSlots.values()].filter((s) => s.repo === repo).length;

  async function pruneOffline(repo: string, token: string, prefix: string) {
    if (io.now() - (lastCleanup.get(repo) ?? 0) < 60_000) {
      return;
    }
    lastCleanup.set(repo, io.now());
    const res = await quiet(io.fetchJson(token, `/repos/${repo}/actions/runners?per_page=100`));
    const list = (res?.data as { runners?: { id: number; name: string; status: string }[] })
      ?.runners;
    await Promise.all(
      (list ?? [])
        .filter((r) => r.status === 'offline' && r.name.startsWith(prefix))
        .map((r) => quiet(io.del(token, `/repos/${repo}/actions/runners/${r.id}`))),
    );
  }

  async function fetchCached<T>(
    token: string,
    route: string,
    extract: (data: unknown) => T[],
  ): Promise<T[]> {
    const res = await io.fetchJson(token, route, etags.get(route));
    if (res.status !== 304) {
      if (res.etag) {
        etags.set(route, res.etag);
      }
      cached.set(route, extract(res.data));
    }
    return (cached.get(route) as T[] | undefined) ?? [];
  }

  async function listQueuedForRepo(repo: string, rc: RunnerRepoConfig, token: string) {
    const runs = await fetchCached<WorkflowRun>(
      token,
      `/repos/${repo}/actions/runs?per_page=30`,
      (d) => (d as { workflow_runs?: WorkflowRun[] })?.workflow_runs ?? [],
    );
    const allowed = new Set(rc.labels);
    const queued: QueuedJob[] = [];
    let inProgress = 0;
    for (const run of runs.filter((r) => r.status === 'queued' || r.status === 'in_progress')) {
      const jobs = await fetchCached<WorkflowJob>(
        token,
        `/repos/${repo}/actions/runs/${run.id}/jobs?filter=latest&per_page=100`,
        (d) => (d as { jobs?: WorkflowJob[] })?.jobs ?? [],
      );
      for (const job of jobs) {
        if (job.labels.length === 0 || !job.labels.every((l) => allowed.has(l))) {
          continue;
        }
        if (job.status === 'in_progress') {
          inProgress += 1;
        } else if (job.status === 'queued') {
          queued.push({
            repo,
            rc,
            job,
            tier: run.event === 'push' ? 0 : 1,
            createdAt: job.created_at ?? run.created_at ?? '',
          });
        }
      }
    }
    queued.sort((a, b) => a.tier - b.tier || a.createdAt.localeCompare(b.createdAt));
    const unclaimedBooting = Math.max(0, activeForRepo(repo) - inProgress);
    return queued.slice(0, Math.max(0, queued.length - unclaimedBooting));
  }

  async function runInSlot(
    slot: number,
    args: string[],
    jitConfig: string,
    extraEnv: globalThis.Record<string, string>,
  ) {
    try {
      await io.spawnRunner(args, `${jitConfig}\n`, extraEnv);
    } finally {
      activeSlots.delete(slot);
    }
  }

  async function poll(config: RunnersConfig, token: string) {
    const candidates: QueuedJob[] = [];
    for (const [repo, rc] of Object.entries(config.repos)) {
      try {
        candidates.push(...(await listQueuedForRepo(repo, rc, token)));
      } catch (error) {
        console.error(`runners poll ${repo}: ${String(error)}`);
      }
    }
    candidates.sort((a, b) => a.tier - b.tier || a.createdAt.localeCompare(b.createdAt));

    const nxToken =
      config.nx_cache_url && config.nx_cache_token_file
        ? io.readPrivate(config.nx_cache_token_file).trim()
        : '';
    const cacheBase = config.cache_base ?? Config.paths.cache;
    const prefix = `spark-ci-${io.hostname()}-`;

    for (const item of candidates) {
      const slot = globalThis.Array.from({ length: config.max_slots }, (_, i) => i).find(
        (i) => !activeSlots.has(i),
      );
      if (slot === undefined) {
        break;
      }
      await pruneOffline(item.repo, token, prefix);
      const name = `${prefix}${slot}-${Math.floor(io.now() / 1000)}`;
      const jit = (await io.postJson(
        token,
        `/repos/${item.repo}/actions/runners/generate-jitconfig`,
        { name, runner_group_id: 1, labels: item.rc.labels, work_folder: '_work' },
      )) as { encoded_jit_config: string };
      const built = buildRunnerArgs(name, item.repo, item.rc, config, {
        hasNxToken: Boolean(nxToken),
        hasMirror: io.exists(path.join(cacheBase, 'mirrors', `${item.repo}.git`)),
      });
      await Promise.all(built.hostDirs.map((d) => io.mkdir(d)));
      console.log(`runners: slot ${slot} launching ${item.repo} job=${item.job.id} (${name})`);
      const extraEnv = nxToken ? { NX_SELF_HOSTED_REMOTE_CACHE_ACCESS_TOKEN: nxToken } : {};
      activeSlots.set(slot, {
        repo: item.repo,
        done: runInSlot(slot, built.args, jit.encoded_jit_config, extraEnv),
      });
    }
  }

  return {
    poll,
    activeCount: () => activeSlots.size,
    idle: () => Promise.all([...activeSlots.values()].map((s) => s.done)),
  };
}

/** CLI entrypoint for `local-ci runners`. */
export async function runRunnersCli(args: ReadonlyArray<string>) {
  const at = args.indexOf('--config');
  const config = loadRunnersConfig(at === -1 ? undefined : args[at + 1]);
  const pool = createRunnerPool();
  const stop = new AbortController();
  process.once('SIGINT', () => stop.abort());
  process.once('SIGTERM', () => stop.abort());
  console.log(
    `runners watching ${Object.keys(config.repos).join(', ')} (max_slots=${config.max_slots}, poll=${config.poll_seconds}s)`,
  );
  while (!stop.signal.aborted) {
    try {
      await pool.poll(config, Github.readToken());
    } catch (error) {
      console.error(`runners poll failed: ${String(error)}`);
    }
    await Bun.sleep(config.poll_seconds * 1000);
  }
  await pool.idle();
}
