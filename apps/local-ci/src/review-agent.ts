import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { parseReview } from '@/review-format';

class ReviewFailureError extends Error {
  override name = 'ReviewFailureError';
}

/** Never echo model output, command arguments, stderr or secrets into public statuses. */
export function reviewReason(error: unknown) {
  return error instanceof ReviewFailureError
    ? error.message
    : 'Agent review could not complete; read its log';
}

export async function reviewLog(file: string, reason: string) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${reason}\n`, { mode: 0o600 });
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

/** Configuration can select a provider/model, never weaken the fixed isolation flags. */
export function agentCommand(configured: Array<string> | undefined, schema: string) {
  const [binary = 'claude', ...options] = configured ?? [];
  const provider = path.basename(binary);
  if (!['claude', 'codex'].includes(provider)) {
    throw new ReviewFailureError('Agent review requires the claude or codex CLI');
  }
  const model: Array<string> = [];
  for (let at = 0; at < options.length; at += 1) {
    const option = options[at];
    if (option === '--model' || option === '-m') {
      const value = options[at + 1];
      if (!value || !/^[\w][\w./:-]*$/u.test(value)) {
        throw new ReviewFailureError('Agent review model argument is invalid');
      }
      model.push('--model', value);
      at += 1;
    } else if (provider === 'claude' && option === '-p') {
      continue;
    } else if (
      provider === 'codex' &&
      ['exec', '-', '--skip-git-repo-check'].includes(option ?? '')
    ) {
      continue;
    } else if (provider === 'codex' && option === '--sandbox' && options[at + 1] === 'read-only') {
      at += 1;
    } else {
      throw new ReviewFailureError('Agent review command has unsupported arguments');
    }
  }
  if (provider === 'codex') {
    // Codex receives all input on stdin; command tools are disabled as well as sandboxed.
    return [
      binary,
      'exec',
      ...model,
      '--ignore-user-config',
      '--ignore-rules',
      '--sandbox',
      'read-only',
      '--skip-git-repo-check',
      '--ephemeral',
      '--disable',
      'hooks',
      '--disable',
      'plugins',
      '--disable',
      'shell_tool',
      '--disable',
      'unified_exec',
      '--disable',
      'multi_agent',
      '--disable',
      'multi_agent_v2',
      '-c',
      'mcp_servers={}',
      '-c',
      'web_search="disabled"',
      '-c',
      'project_doc_max_bytes=0',
      '-',
    ];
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
      const [out, , exit] = await Promise.all([
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
        child.exited,
      ]);
      if (stopped) {
        throw new ReviewFailureError(`Agent review ${stopped}`);
      }
      if (exit !== 0) {
        throw new ReviewFailureError('Agent review CLI failed; check host login');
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
    await reviewLog(options.logFile, reason);
    throw new ReviewFailureError(reason);
  }
}
