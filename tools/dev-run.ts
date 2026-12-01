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

type OwnedProcess = { readonly started: string; readonly command: string };

type RunRecord = {
  readonly pid: number;
  readonly children: ReadonlyArray<number>;
  readonly identities?: Record<string, string>;
  readonly tailnet?: Tailnet;
  readonly descendants?: Record<string, OwnedProcess>;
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

/** The command line of `pid`, or an empty string when no process has it. */
function commandOf(pid: number): string {
  const run = Bun.spawnSync(['ps', '-p', String(pid), '-o', 'command='], { stdout: 'pipe' });
  return run.exitCode === 0 ? run.stdout.toString().trim() : '';
}

function descendants(parents: ReadonlyArray<number>): Record<string, OwnedProcess> {
  const table = Bun.spawnSync(['ps', '-axo', 'pid=,ppid=']);
  if (table.exitCode !== 0) {
    throw new Error('Could not inspect dev process descendants.');
  }
  const rows = table.stdout
    .toString()
    .trim()
    .split('\n')
    .map((line) => line.trim().split(/\s+/u).map(Number));
  const found = new Set(parents);
  for (let size = -1; size !== found.size;) {
    ({ size } = found);
    for (const [pid, parent] of rows) {
      if (pid && parent && found.has(parent)) {
        found.add(pid);
      }
    }
  }
  return Object.fromEntries(
    [...found]
      .filter((pid) => !parents.includes(pid))
      .map((pid) => [pid, { started: identity(pid), command: commandOf(pid) }]),
  );
}

function matches(pid: number, saved: OwnedProcess) {
  return (
    saved.started !== '' &&
    saved.command !== '' &&
    identity(pid) === saved.started &&
    commandOf(pid) === saved.command
  );
}

export function writeRunRecord(root: string, children: ReadonlyArray<Bun.Subprocess>) {
  const previous = readRunRecord(root);
  const active = children.filter((child) => child.exitCode === null);
  saveRunRecord(root, {
    ...previous,
    descendants: { ...previous.descendants, ...descendants(active.map((child) => child.pid)) },
    children: [...new Set([...previous.children, ...active.map((child) => child.pid)])],
    identities: {
      ...previous.identities,
      ...Object.fromEntries(active.map((child) => [child.pid, identity(child.pid)])),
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
    const survivors = Object.fromEntries(
      Object.entries(record.descendants ?? {}).filter(([pid, saved]) =>
        matches(Number(pid), saved),
      ),
    );
    if (remaining.length > 0 || Object.keys(survivors).length > 0) {
      saveRunRecord(root, { ...record, children: remaining, descendants: survivors });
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

function signal(pid: number, value: NodeJS.Signals) {
  try {
    process.kill(pid, value);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ESRCH') {
      throw error;
    }
  }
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
  let tracked = { ...record.descendants };
  const servers = () => {
    const supervisors = record.children.filter((pid) => {
      const saved = record.identities?.[String(pid)];
      return (!saved || identity(pid) === saved) && ours(pid, `${root}/node_modules/.bin/portless`);
    });
    const verified = Object.entries(tracked)
      .filter(([pid, saved]) => matches(Number(pid), saved))
      .map(([pid]) => Number(pid));
    tracked = { ...tracked, ...descendants([...supervisors, ...verified]) };
    return [
      ...new Set([
        ...supervisors,
        ...Object.entries(tracked)
          .filter(([pid, saved]) => matches(Number(pid), saved))
          .map(([pid]) => Number(pid)),
      ]),
    ];
  };
  if (!runner && servers().length === 0 && !record.tailnet) {
    removeRunRecord(root);
    return false;
  }
  if (runner) {
    signal(record.pid, 'SIGTERM');
  }
  const targets = servers();
  saveRunRecord(root, { ...record, descendants: tracked });
  for (const pid of targets) {
    signal(pid, 'SIGTERM');
  }
  const until = Date.now() + timeoutMs;
  while (
    Date.now() < until &&
    ((!record.identities && ours(record.pid, `${root}/tools/dev.ts`)) || servers().length > 0)
  ) {
    await Bun.sleep(100);
  }
  for (const pid of servers()) {
    signal(pid, 'SIGKILL');
  }
  if (record.tailnet) {
    try {
      stopTailnet(record.tailnet);
    } catch (error) {
      saveRunRecord(root, { pid: 0, children: [], tailnet: record.tailnet });
      throw error;
    }
  }
  removeRunRecord(root);
  return true;
}
