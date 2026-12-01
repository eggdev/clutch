import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { stopTailnet } from '@tools/dev-tailnet';
import type { Tailnet } from '@tools/dev-tailnet';

const isAlive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

/**
 * Takes the lock file. When a live process holds it, waits for that process to
 * finish its starts. A lock from a process that has ended is taken over.
 */
export async function acquireLock(file: string, timeoutMs = 120_000): Promise<() => void> {
  mkdirSync(path.dirname(file), { recursive: true });
  const until = Date.now() + timeoutMs;
  for (;;) {
    try {
      writeFileSync(file, String(process.pid), { flag: 'wx' });
      return () => {
        if (existsSync(file)) {
          unlinkSync(file);
        }
      };
    } catch {
      const holder = Number(readFileSync(file, 'utf-8'));
      if (!isAlive(holder)) {
        unlinkSync(file);
      } else if (Date.now() > until) {
        throw new Error(`Another dev run (PID ${holder}) holds ${file}. Wait for it, or stop it.`);
      } else {
        await Bun.sleep(250);
      }
    }
  }
}

/** The record of a run that started servers, so `--stop` finds that run and only that run. */
export const runRecordPath = (root: string) => path.join(root, '.data/dev-run.json');

type RunRecord = {
  readonly pid: number;
  readonly children: ReadonlyArray<number>;
  readonly identities?: Record<string, string>;
  readonly tailnet?: Tailnet;
};

export function readRunRecord(root: string): RunRecord {
  return existsSync(runRecordPath(root))
    ? JSON.parse(readFileSync(runRecordPath(root), 'utf-8'))
    : { pid: process.pid, children: [] };
}

export function saveRunRecord(root: string, record: RunRecord) {
  mkdirSync(path.dirname(runRecordPath(root)), { recursive: true });
  writeFileSync(runRecordPath(root), JSON.stringify(record));
}

function identity(pid: number): string {
  const run = Bun.spawnSync(['ps', '-p', String(pid), '-o', 'lstart=']);
  return run.exitCode === 0 ? run.stdout.toString().trim() : '';
}

export function writeRunRecord(root: string, children: ReadonlyArray<Bun.Subprocess>) {
  const previous = readRunRecord(root);
  saveRunRecord(root, {
    ...previous,
    children: [...new Set([...previous.children, ...children.map((child) => child.pid)])],
    identities: {
      ...previous.identities,
      ...Object.fromEntries(children.map((child) => [child.pid, identity(child.pid)])),
    },
  });
}

function removeRunRecord(root: string) {
  try {
    unlinkSync(runRecordPath(root));
  } catch {
    // Already gone.
  }
}

export async function finishRun(root: string, children: ReadonlyArray<Bun.Subprocess>) {
  const release = await acquireLock(path.join(root, '.data/dev.lock'));
  try {
    const record = readRunRecord(root);
    const remaining = record.children.filter(
      (pid) => !children.some((child) => child.pid === pid) && isAlive(pid),
    );
    if (remaining.length > 0) {
      saveRunRecord(root, { ...record, children: remaining });
    } else {
      if (record.tailnet) {
        stopTailnet(record.tailnet);
      }
      removeRunRecord(root);
    }
  } finally {
    release();
  }
}

/** The command line of `pid`, or an empty string when no process has it. */
function commandOf(pid: number): string {
  const run = Bun.spawnSync(['ps', '-p', String(pid), '-o', 'command='], { stdout: 'pipe' });
  return run.exitCode === 0 ? run.stdout.toString().trim() : '';
}

/**
 * Stops every owned server in the merged record, then kills any survivor after
 * `timeoutMs`. Both the checkout path and recorded process start time must
 * match before a signal. Older records use the checkout path alone.
 */
export async function stopRun(
  root: string,
  { timeoutMs = 10_000, identify = commandOf } = {},
): Promise<boolean> {
  const file = runRecordPath(root);
  if (!existsSync(file)) {
    return false;
  }
  const record = JSON.parse(readFileSync(file, 'utf-8')) as RunRecord;
  const ours = (pid: number, marker: string) => identify(pid).includes(marker);
  const runner = !record.identities && ours(record.pid, `${root}/tools/dev.ts`);
  const servers = () =>
    record.children.filter((pid) => {
      const saved = record.identities?.[String(pid)];
      return (!saved || identity(pid) === saved) && ours(pid, `${root}/node_modules/.bin/portless`);
    });
  if (record.tailnet) {
    stopTailnet(record.tailnet);
  }
  if (!runner && servers().length === 0 && !record.tailnet) {
    removeRunRecord(root);
    return false;
  }
  if (runner) {
    process.kill(record.pid, 'SIGTERM');
  }
  for (const pid of servers()) {
    process.kill(pid, 'SIGTERM');
  }
  const until = Date.now() + timeoutMs;
  while (
    Date.now() < until &&
    ((!record.identities && ours(record.pid, `${root}/tools/dev.ts`)) || servers().length > 0)
  ) {
    await Bun.sleep(100);
  }
  for (const pid of servers()) {
    process.kill(pid, 'SIGKILL');
  }
  removeRunRecord(root);
  return true;
}
