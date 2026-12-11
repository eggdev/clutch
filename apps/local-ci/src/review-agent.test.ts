import { expect, test } from 'bun:test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import * as ReviewAgent from '@/review-agent';

/** The envelope that `claude -p --output-format json` prints when the prompt does not fit. */
const tooLong = JSON.stringify({
  type: 'result',
  subtype: 'success',
  is_error: true,
  result: 'Prompt is too long',
});

test('a CLI failure gets a fixed reason, and the log keeps the exit, the envelope and stderr', () => {
  expect(ReviewAgent.cliFailure(1, tooLong, '')).toEqual({
    reason: 'Agent review CLI failed: the prompt is too long for the model',
    detail: 'exit: 1\nresult: success: Prompt is too long\nstderr (last 2048 bytes):\n\n',
    permanent: true,
  });
  expect(ReviewAgent.cliFailure(1, '', 'API Error: 429 rate_limit_error').permanent).toBe(false);
  expect(ReviewAgent.cliFailure(1, '', 'Not logged in. Run claude login.').reason).toBe(
    'Agent review CLI failed; check host login',
  );
  expect(ReviewAgent.cliFailure(1, '', 'API Error: 429 rate_limit_error').reason).toBe(
    'Agent review CLI failed: the model is rate limited or overloaded',
  );
  expect(ReviewAgent.cliFailure(3, 'partial output', 'segfault').reason).toBe(
    'Agent review CLI failed with exit 3; read its log',
  );
  const weeklyLimit = JSON.stringify({
    type: 'result',
    subtype: 'error',
    is_error: true,
    result: "You've hit your weekly limit · resets Dec 14, 12pm (America/New_York)",
  });
  expect(ReviewAgent.cliFailure(1, weeklyLimit, '')).toEqual({
    reason: 'Agent review CLI failed: the model hit a usage or weekly limit',
    detail:
      "exit: 1\nresult: error: You've hit your weekly limit · resets Dec 14, 12pm (America/New_York)\nstderr (last 2048 bytes):\n\n",
    permanent: true,
  });
});

test('a reason never carries CLI output, and the log keeps only the end of stderr', () => {
  const failure = ReviewAgent.cliFailure(2, '', `${'a'.repeat(5000)}secret-ish tail`);
  expect(failure.reason).not.toContain('secret-ish');
  expect(failure.detail).toContain('secret-ish tail');
  expect(failure.detail).not.toContain('a'.repeat(2049));
  // Output that is not an error envelope, such as a review, stays out of the log.
  expect(
    ReviewAgent.cliFailure(1, '{"is_error":false,"result":"private review"}', '').detail,
  ).not.toContain('private review');
});

test('runAgent names a prompt that is too long and writes the detail to the log', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'local-ci-agent-failure-'));
  const script = path.join(dir, 'agent.ts');
  const logFile = path.join(dir, 'review.log');
  try {
    await writeFile(
      script,
      `await Bun.stdin.text(); console.log(${JSON.stringify(tooLong)}); console.error('stderr line'); process.exit(1);`,
    );
    await expect(
      ReviewAgent.runAgent({
        command: [process.execPath, script],
        cwd: dir,
        prompt: 'a diff too large to review',
        signal: new AbortController().signal,
        minutes: 1,
        logFile,
      }),
    ).rejects.toThrow('the prompt is too long for the model');
    const failure = await ReviewAgent.runAgent({
      command: [process.execPath, script],
      cwd: dir,
      prompt: 'the same diff again',
      signal: new AbortController().signal,
      minutes: 1,
      logFile,
    }).catch((error: unknown) => error);
    // The same diff fails the same way, so the service ends this head's review instead of retrying it.
    expect(ReviewAgent.reviewPermanent(failure)).toBe(true);
    expect(await readFile(logFile, 'utf-8')).toBe(
      'Agent review CLI failed: the prompt is too long for the model\nexit: 1\nresult: success: Prompt is too long\nstderr (last 2048 bytes):\nstderr line\n\n',
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('a bad review command is permanent, and a missing CLI or a login failure is not', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'local-ci-agent-permanent-'));
  try {
    const bad = (() => {
      try {
        return ReviewAgent.agentCommand(['claude', '--dangerously-skip-permissions'], '{}');
      } catch (error) {
        return error;
      }
    })();
    expect(ReviewAgent.reviewPermanent(bad)).toBe(true);
    const missing = await ReviewAgent.runAgent({
      command: ['claude-review-cli-that-does-not-exist'],
      cwd: dir,
      prompt: '',
      signal: new AbortController().signal,
      minutes: 1,
      logFile: path.join(dir, 'review.log'),
    }).catch((error: unknown) => error);
    expect(ReviewAgent.reviewPermanent(missing)).toBe(false);
    expect(ReviewAgent.cliFailure(1, '', 'Not logged in. Run claude login.').permanent).toBe(false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
