import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { parseReview } from '@/review-format';

class ReviewFailureError extends Error {
  override name = 'ReviewFailureError';

  /** What the host's log keeps beyond the reason, such as the end of the CLI's stderr. */
  readonly detail: string;

  /** The same input fails the same way, such as a prompt too long for the model or a bad command. */
  readonly permanent: boolean;

  constructor(message: string, detail = '', permanent = false) {
    super(message);
    this.detail = detail;
    this.permanent = permanent;
  }
}

/** Never echo model output, command arguments, stderr or secrets into public statuses. */
export function reviewReason(error: unknown) {
  return error instanceof ReviewFailureError
    ? error.message
    : 'Agent review could not complete; read its log';
}

/** Whether a retry of the same head would fail the same way, so the service does not retry it. */
export function reviewPermanent(error: unknown) {
  return error instanceof ReviewFailureError && error.permanent;
}

/** What the host's log keeps of a failure beyond its reason. Empty for an error with none. */
export function reviewDetail(error: unknown) {
  return error instanceof ReviewFailureError ? error.detail : '';
}

/** The review log, readable by the host user only: the reason, then the detail of a CLI failure. */
export async function reviewLog(file: string, reason: string, detail = '') {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${reason}\n${detail}`, { mode: 0o600 });
}

/** The most of the CLI's stderr that the log keeps: its end, where the error is. */
const stderrTail = 2048;

/** The error text of a JSON result envelope that says `is_error`, such as "Prompt is too long". */
function errorEnvelope(out: string) {
  try {
    const envelope: unknown = JSON.parse(out.trim());
    if (
      typeof envelope === 'object' &&
      envelope !== null &&
      'is_error' in envelope &&
      envelope.is_error === true
    ) {
      const subtype = 'subtype' in envelope ? String(envelope.subtype) : 'error';
      const result = 'result' in envelope ? String(envelope.result).slice(0, 500) : '';
      return `${subtype}: ${result}`;
    }
  } catch {
    // Not an envelope: the CLI failed before it wrote one.
  }
  return '';
}

/**
 * The status reason and the log detail of a CLI that exited `exit`. The
 * reason is one of a few fixed sentences, so no CLI output reaches a public
 * status. The detail keeps the exit code, the error of a result envelope and
 * the last 2 KB of stderr for the host's log.
 */
export function cliFailure(exit: number, out: string, err: string) {
  const envelope = errorEnvelope(out);
  const text = `${envelope}\n${err}`;
  let reason = `Agent review CLI failed with exit ${exit}; read its log`;
  const tooLong = /prompt is too long|context (?:length|window)|too many (?:input )?tokens/iu.test(
    text,
  );
  const quotaExhausted = /weekly limit|usage limit|hit your .*limit/iu.test(text);
  if (tooLong) {
    reason = 'Agent review CLI failed: the prompt is too long for the model';
  } else if (/not logged in|log ?in|authenticat|api key|\b401\b/iu.test(text)) {
    reason = 'Agent review CLI failed; check host login';
  } else if (quotaExhausted) {
    reason = 'Agent review CLI failed: the model hit a usage or weekly limit';
  } else if (/rate.?limit|overloaded|\b429\b|\b529\b/iu.test(text)) {
    reason = 'Agent review CLI failed: the model is rate limited or overloaded';
  }
  const detail = [
    `exit: ${exit}`,
    ...(envelope ? [`result: ${envelope}`] : []),
    `stderr (last ${stderrTail} bytes):`,
    err.slice(-stderrTail),
  ].join('\n');
  return { reason, detail: `${detail}\n`, permanent: tooLong || quotaExhausted };
}

export function agentEnvironment(source: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const allowed = new Set([
    'PATH',
    'HOME',
    'LANG',
    'LC_ALL',
    'TERM',
    'SSL_CERT_FILE',
    'SSL_CERT_DIR',
  ]);
  return {
    ...Object.fromEntries(Object.entries(source).filter(([name]) => allowed.has(name))),
    NO_COLOR: '1',
  };
}

/** Configuration can select a Claude model, never weaken the fixed isolation flags. */
export function agentCommand(configured: Array<string> | undefined, schema: string) {
  const [binary = 'claude', ...options] = configured ?? [];
  if (path.basename(binary) !== 'claude') {
    throw new ReviewFailureError('Agent review requires the isolated Claude CLI', '', true);
  }
  const model: Array<string> = [];
  for (let at = 0; at < options.length; at += 1) {
    const option = options[at];
    if (option === '--model' || option === '-m') {
      const value = options[at + 1];
      if (!value || !/^[\w][\w./:-]*$/u.test(value)) {
        throw new ReviewFailureError('Agent review model argument is invalid', '', true);
      }
      model.push('--model', value);
      at += 1;
    } else if (option === '-p') {
      continue;
    } else {
      throw new ReviewFailureError('Agent review command has unsupported arguments', '', true);
    }
  }
  return [
    binary,
    '-p',
    ...model,
    '--restricted',
    '--safe-mode',
    '--setting-sources',
    '',
    '--settings',
    '{"disableAllHooks":true}',
    '--strict-mcp-config',
    '--mcp-config',
    '{"mcpServers":{}}',
    '--disable-slash-commands',
    '--no-chrome',
    '--tools',
    'Read,Glob,Grep',
    '--permission-mode',
    'dontAsk',
    '--permission-prompts',
    'none',
    '--no-session-persistence',
    '--output-format',
    'json',
    '--json-schema',
    schema,
  ];
}

/** Runs one host CLI in its own process group, bounded even if it leaves children. */
export async function runAgent(options: {
  command: Array<string>;
  cwd: string;
  prompt: string;
  signal: AbortSignal;
  minutes: number;
  logFile: string;
}) {
  try {
    if (!options.command[0] || !Bun.which(options.command[0])) {
      throw new ReviewFailureError('Agent review CLI is missing; install it and check host login');
    }
    if (options.signal.aborted) {
      throw new ReviewFailureError('Agent review cancelled by a newer commit');
    }
    let stopped = '';
    const child = Bun.spawn(options.command, {
      env: agentEnvironment(),
      cwd: options.cwd,
      stdin: new Blob([options.prompt]),
      stdout: 'pipe',
      stderr: 'pipe',
      detached: true,
    });
    const kill = () => {
      try {
        process.kill(-child.pid, 'SIGKILL');
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ESRCH') {
          throw error;
        }
      }
    };
    const abort = () => {
      stopped = 'cancelled';
      kill();
    };
    options.signal.addEventListener('abort', abort, { once: true });
    const timer = setTimeout(() => {
      stopped = 'timed out';
      kill();
    }, options.minutes * 60_000);
    try {
      const [out, err, exit] = await Promise.all([
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
        child.exited,
      ]);
      if (stopped) {
        throw new ReviewFailureError(`Agent review ${stopped}`);
      }
      if (exit !== 0) {
        const failure = cliFailure(exit, out, err);
        throw new ReviewFailureError(failure.reason, failure.detail, failure.permanent);
      }
      await reviewLog(options.logFile, 'Agent review CLI completed');
      try {
        return parseReview(out);
      } catch {
        throw new ReviewFailureError('Agent review returned malformed JSON or invalid findings');
      }
    } finally {
      clearTimeout(timer);
      options.signal.removeEventListener('abort', abort);
      kill();
    }
  } catch (error) {
    const reason = reviewReason(error);
    const detail = reviewDetail(error);
    await reviewLog(options.logFile, reason, detail);
    throw new ReviewFailureError(reason, detail, reviewPermanent(error));
  }
}
