import { logOf, logRoot } from '@tools/github/local-ci';
import type { Check } from '@tools/github/status';
import { Option } from 'effect';

const ansi = new RegExp(String.raw`${String.fromCodePoint(27)}\[[0-9;]*[A-Za-z]`, 'gu');

/**
 * A line of an `act` log without its ANSI codes, the `[Workflow/job]` prefix,
 * and the `|` that marks a step's output or the `❓` that marks a command.
 */
const clean = (line: string) =>
  line
    .replaceAll(ansi, '')
    .replace(/^\[[^\]]*\] ?/u, '')
    .replace(/^\s*(?:\| ?|❓\s+)/u, '')
    .trimEnd();

export type Failure = {
  check: string;
  /** Where the log is on the machine that runs local CI. */
  log: string;
  step?: string;
  /** The Nx tasks that failed, each with its own output. */
  tasks: Array<{ name: string; output: string }>;
  tail: string;
};

/** The step name in act's `❌  Failure - Main <step> [time]` line. */
const failedStep = /^\s*❌\s+Failure - (?:Main |Pre |Post )?(.+?)(?: \[[^\]]*\])?$/u;

/**
 * The failed step and the failed Nx tasks in a local CI job log, which `act`
 * writes. Nx groups a failed task's output as `::group::❌ > nx run <task>`,
 * so the task output comes from the log.
 */
export function readJobLog(log: string, lines = 40) {
  const rows = log.split('\n').map(clean);
  const listed: Array<string> = [];
  const start = rows.lastIndexOf('Failed tasks:');
  if (start !== -1) {
    for (const row of rows.slice(start + 1)) {
      const task = /^- (\S+)$/u.exec(row)?.[1];
      if (task) {
        listed.push(task);
      } else if (row !== '') {
        break;
      }
    }
  }
  const tasks = listed.map((name) => {
    const open = rows.findIndex(
      (row) => row.startsWith('::group::') && row.endsWith(`> nx run ${name}`),
    );
    if (open === -1) {
      return { name, output: '' };
    }
    const close = rows.findIndex((row, index) => index > open && row === '::endgroup::');
    return {
      name,
      output: rows
        .slice(open + 1, close === -1 ? undefined : close)
        .join('\n')
        .trim(),
    };
  });
  const failed = rows.findLastIndex((row) => failedStep.test(row));
  const end = failed === -1 ? rows.length : failed;
  const step =
    failed === -1
      ? undefined
      : failedStep.exec(Option.getOrThrow(Option.fromUndefinedOr(rows[failed])))?.[1];
  const stepAt = rows.findLastIndex((row, index) => index < end && row.startsWith('⭐ Run '));
  const tail = rows
    .slice(Math.max(stepAt + 1, end - lines), end)
    .filter((row) => !row.startsWith('::group::') && row !== '::endgroup::')
    .join('\n')
    .trim();
  return { ...(step === undefined ? {} : { step }), tasks, tail };
}

/**
 * The failed checks of a PR, each with the end of its local CI log. The logs
 * are on the machine that runs local CI, so a session elsewhere reads none.
 */
export async function failures(
  checks: Array<Check>,
  where: { repo: string; sha: string; root?: string },
): Promise<Array<Failure>> {
  const found: Array<Failure> = [];
  for (const check of checks.filter((item) => item.state === 'fail')) {
    const log = logOf(where.root ?? logRoot(), where.repo, where.sha, check.name);
    const file = Bun.file(log);
    found.push(
      (await file.exists())
        ? { check: check.name, log, ...readJobLog(await file.text()) }
        : {
            check: check.name,
            log,
            tasks: [],
            tail: 'No local CI log on this machine. Read it on the machine that runs local CI.',
          },
    );
  }
  return found;
}

export function renderFailures(found: Array<Failure>) {
  if (found.length === 0) {
    return 'No check failed.';
  }
  return found
    .map((failure) => {
      const head = `== ${failure.check}${failure.step ? `, step: ${failure.step}` : ''}\n${failure.log}`;
      const tasks = failure.tasks.map(
        (task) => `-- Nx task ${task.name} failed:\n${task.output || '(no output in the log)'}`,
      );
      return [head, ...tasks, `-- End of the log:\n${failure.tail}`].join('\n');
    })
    .join('\n\n');
}
