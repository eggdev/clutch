import { rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { lock, stateDir } from '@tools/deploy-lock';
import { ciLogin } from '@tools/github/auto-merge-checks';
import { retrying } from '@tools/github/command';
import { defaultBranch, duration, must, realClock } from '@tools/github/github';
import type { Clock } from '@tools/github/github';
import { ask } from '@tools/github/needs-owner';
import { release } from '@tools/release/publish';
import type { Context } from '@tools/sprig/context';
import { reason } from '@tools/sprig/context';
import { status, tick } from '@tools/sprig/promote';

/**
 * `bun run sprig tick | watch [--interval 30s] [--for 1h] | status`: the
 * Sprig promoter. `tick` takes one step, under a machine lock, so two ticks
 * never overlap. `watch` runs a tick at each interval, outlives a failed
 * tick, and with `--for` stops between two ticks once that time has passed.
 * tools/sprig/sprig.service runs `watch` from a clean clone. `status` reads
 * the range and changes nothing on GitHub. See
 * docs/contributing/operations/sprig.md.
 */
export const usage = 'Usage: bun run sprig tick | watch [--interval 30s] [--for 1h] | status';

const root = path.resolve(import.meta.dir, '../..');

/** The local CI binary that apps/local-ci installs. */
const localCiBin = path.join(homedir(), '.local/share/local-ci/local-ci');

/** The real commands of a tick, from the clone at `root`. */
export async function liveContext(log: (line: string) => void): Promise<Context> {
  const run = retrying;
  const repo = await must(run, [
    'gh',
    'repo',
    'view',
    '--json',
    'nameWithOwner',
    '--jq',
    '.nameWithOwner',
  ]);
  return {
    run,
    root,
    repo,
    trunk: await defaultBranch(run),
    login: await ciLogin(run),
    clock: realClock,
    log,
    localCi: (sha, jobs) => run([localCiBin, 'test', repo, sha, ...jobs]),
    release: (sha) => release({ root, expect: sha, log }),
    deploy: async (sha) => {
      const { deploy, spawnRun } = await import('@tools/deploy');
      return deploy(root, spawnRun, sha, log);
    },
    ask: async (title, body) => {
      const file = path.join(tmpdir(), `sprig-ask-${process.pid}-${Date.now()}.md`);
      await writeFile(file, body);
      try {
        await ask(run, title, file);
      } finally {
        await rm(file, { force: true });
      }
    },
  };
}

/** One tick under the machine's Sprig lock of the repository. */
export async function lockedTick(context: Context): Promise<boolean> {
  const unlock = await lock(stateDir(context.repo), context.log, 'sprig');
  try {
    return await tick(context);
  } finally {
    await unlock();
  }
}

/**
 * Runs a tick every `interval` milliseconds, for `span` milliseconds or
 * forever. When `maxInterval` is set, consecutive `false` (idle) ticks
 * back off exponentially up to `maxInterval` and reset on activity or errors.
 */
export async function watch(
  step: (() => Promise<boolean>) | (() => Promise<void>),
  options: {
    interval: number;
    maxInterval?: number;
    clock: Clock;
    log: (line: string) => void;
    span?: number;
    /** Stops the loop after the running tick. */
    stop?: AbortSignal;
  },
) {
  const maxInterval = Math.max(options.interval, options.maxInterval ?? options.interval);
  let idleTicks = 0;
  const end = options.span === undefined ? Infinity : options.clock.now() + options.span;
  while (options.clock.now() < end && !options.stop?.aborted) {
    let active = true;
    try {
      active = (await step()) !== false;
    } catch (error) {
      options.log(`The tick failed: ${reason(error)}`);
    }
    if (options.stop?.aborted) {
      return;
    }
    const delay = active
      ? options.interval
      : Math.min(maxInterval, options.interval * 2 ** idleTicks);
    idleTicks = active ? 0 : idleTicks + 1;
    await options.clock.sleep(delay);
  }
}

/**
 * Runs `watch` with a SIGTERM that waits for the running tick, so that
 * `systemctl stop` never cuts a revert, a release or a deploy short.
 */
async function watchUntilStopped(context: Context, timing: { interval: number; span?: number }) {
  const stop = new AbortController();
  let busy = false;
  process.on('SIGTERM', () => {
    if (!busy) {
      process.exit(0);
    }
    stop.abort();
    context.log('Sprig stops after the running tick.');
  });
  const step = async () => {
    busy = true;
    try {
      return await lockedTick(context);
    } finally {
      busy = false;
    }
  };
  await watch(step, {
    ...timing,
    maxInterval: Math.max(timing.interval, 300_000),
    clock: realClock,
    log: context.log,
    stop: stop.signal,
  });
}

/** Runs `bun run sprig <command>`. Returns the exit code. */
export async function runSprig(args: Array<string>, log: (line: string) => void = console.log) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { interval: { type: 'string', default: '30s' }, for: { type: 'string' } },
  });
  const [command, ...rest] = positionals;
  if (rest.length > 0 || !command || !['tick', 'watch', 'status'].includes(command)) {
    throw new Error(usage);
  }
  const context = await liveContext(log);
  if (command === 'tick') {
    await lockedTick(context);
  } else if (command === 'watch') {
    const interval = duration(values.interval);
    log(`Sprig watches ${context.repo} every ${values.interval}.`);
    const span = values.for === undefined ? {} : { span: duration(values.for) };
    await watchUntilStopped(context, { interval, ...span });
  } else {
    for (const line of await status(context)) {
      log(line);
    }
  }
  return 0;
}

if (import.meta.main) {
  try {
    process.exitCode = await runSprig(process.argv.slice(2));
  } catch (error) {
    console.error(reason(error));
    process.exitCode = 1;
  }
}
