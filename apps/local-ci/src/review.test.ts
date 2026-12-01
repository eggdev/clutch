import { expect, test } from 'bun:test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import type { Review } from '@/review';
import { parseReview, renderReview, runAgent } from '@/review';

const review: Review = {
  summary: 'Found two problems.',
  findings: [
    {
      level: 'blocking',
      path: 'apps/a.ts',
      line: 7,
      rule: 'Handle failures',
      message: 'The request can be dropped.',
    },
    {
      level: 'owner',
      path: 'rules.json',
      line: 2,
      rule: 'A weaker check',
      message: 'weaker check: removes the required job.',
    },
  ],
};

test('review JSON is validated and rendered with the reader marker, head and parseable owner line', () => {
  const result = parseReview(JSON.stringify({ structured_output: review }));
  expect(renderReview('a'.repeat(40), result)).toContain(
    `## Agent review\n<!-- clutch-agent-review -->\nHead: ${'a'.repeat(40)}`,
  );
  expect(renderReview('a'.repeat(40), result)).toContain(
    '- owner `rules.json:2`: A weaker check: weaker check: removes the required job.',
  );
  expect(() => parseReview('{}')).toThrow('structured');
  expect(() =>
    parseReview(
      JSON.stringify({ ...review, findings: [{ ...review.findings[0], level: 'maybe' }] }),
    ),
  ).toThrow('malformed');
  expect(() =>
    parseReview(
      JSON.stringify({ ...review, findings: [{ ...review.findings[1], message: 'no cause' }] }),
    ),
  ).toThrow('cause');
});

test('host CLI receives the prompt and reports missing commands, auth failure and timeout', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'local-ci-agent-'));
  const script = path.join(dir, 'agent.ts');
  const options = {
    command: [process.execPath, script],
    cwd: dir,
    prompt: 'review the full diff',
    signal: new AbortController().signal,
    minutes: 1,
    logFile: path.join(dir, 'review.log'),
  };
  try {
    await writeFile(
      script,
      `if ((await Bun.stdin.text()) !== 'review the full diff') process.exit(2); console.log(${JSON.stringify(JSON.stringify(review))});`,
    );
    expect(await runAgent(options)).toEqual(review);
    await expect(
      runAgent({ ...options, command: ['local-ci-command-does-not-exist'] }),
    ).rejects.toThrow('CLI is missing');
    await writeFile(script, "console.error('Not logged in'); process.exit(1);");
    await expect(runAgent(options)).rejects.toThrow('check host login');
    await writeFile(script, 'setInterval(() => {}, 1000);');
    await expect(runAgent({ ...options, minutes: 0.001 })).rejects.toThrow('timed out');
    const controller = new AbortController();
    controller.abort();
    await expect(runAgent({ ...options, signal: controller.signal })).rejects.toThrow('cancelled');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
