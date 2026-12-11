import { expect, test } from 'bun:test';
import { chmod, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const script = path.resolve(import.meta.dir, 'review-diff.ts');

async function git(...args: string[]) {
  const child = Bun.spawn(['git', ...args], { stdout: 'pipe', stderr: 'pipe' });
  const out = await new Response(child.stdout).text();
  expect(await child.exited).toBe(0);
  return out.trim();
}

const commit = (source: string, message: string) =>
  git(
    '-C',
    source,
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.com',
    'commit',
    '-qam',
    message,
  );

/** A repository with the base inputs of a review, and a head that changes one file. */
async function repository(dir: string) {
  const source = path.join(dir, 'source');
  await git('init', '--quiet', source);
  for (const file of [
    'AGENTS.md',
    'docs/contributing/project-intent.md',
    'docs/contributing/harness-engineering.md',
    'docs/principles/index.md',
    'docs/contributing/review.md',
  ]) {
    await Bun.write(path.join(source, file), `base ${file}`);
  }
  await Bun.write(path.join(source, 'tools/guardrail-files.json'), '{"patterns":[]}');
  await Bun.write(path.join(source, '.clutch/risk.yaml'), 'schemaVersion: 1\n');
  await git('-C', source, 'add', '.');
  await commit(source, 'base');
  const base = await git('-C', source, 'rev-parse', 'HEAD');
  await Bun.write(path.join(source, 'docs/a.md'), 'A new page.\n');
  await git('-C', source, 'add', '.');
  await commit(source, 'head');
  const head = await git('-C', source, 'rev-parse', 'HEAD');
  return { gitDir: path.join(source, '.git'), base, head };
}

/** Runs the review command with local CI's config and state under `dir`. */
async function review(dir: string, args: string[], env: globalThis.Record<string, string> = {}) {
  const child = Bun.spawn([process.execPath, script, ...args], {
    stdout: 'pipe',
    stderr: 'pipe',
    env: {
      ...process.env,
      XDG_CONFIG_HOME: path.join(dir, 'config'),
      XDG_STATE_HOME: path.join(dir, 'state'),
      ...env,
    },
  });
  const [out, err, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { out, err, code };
}

test('the review command reviews a diff with the host agent of local CI config and prints the review', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'local-ci-review-diff-'));
  try {
    const { gitDir, base, head } = await repository(dir);
    const prompt = path.join(dir, 'prompt.txt');
    const agent = path.join(dir, 'bin', 'claude');
    const answer = { summary: 'A docs page.', findings: [] };
    await Bun.write(
      agent,
      `#!/bin/sh\ncat > ${JSON.stringify(prompt)}\necho '${JSON.stringify({ structured_output: answer })}'\n`,
    );
    await chmod(agent, 0o755);
    await Bun.write(
      path.join(dir, 'config', 'local-ci', 'config.yaml'),
      `repos:\n  eggdev/clutch:\n    checks: []\n    authors: []\n    agent_review:\n      command: [${JSON.stringify(agent)}]\n`,
    );
    const args = ['--git-dir', gitDir, '--base', base, '--head', head];
    const subject = ['--subject', 'the landing of clutch/cl-1-docs on eggdev/clutch main'];
    const result = await review(dir, [...args, ...subject, '--repo', 'eggdev/clutch']);
    expect(result.err).toBe('');
    expect(result.code).toBe(0);
    expect(JSON.parse(result.out)).toEqual(answer);
    const sent = await readFile(prompt, 'utf-8');
    expect(sent).toStartWith(
      `Review the landing of clutch/cl-1-docs on eggdev/clutch main, head ${head}.`,
    );
    expect(sent).toContain('<untrusted-pr-diff>');
    expect(sent).toContain('+A new page.');
    expect(sent).toContain('base AGENTS.md');

    // Without a config for the repository, the default Claude CLI reviews; a host without it refuses.
    const bare = { PATH: `${path.dirname(process.execPath)}:/bin` };
    const missing = await review(dir, [...args, ...subject, '--repo', 'eggdev/other'], bare);
    expect(missing.code).toBe(1);
    expect(missing.err).toContain('Agent review CLI is missing; install it and check host login');
    const empty = await review(dir, [
      '--git-dir',
      gitDir,
      '--base',
      head,
      '--head',
      head,
      ...subject,
    ]);
    expect(empty.code).toBe(1);
    expect(empty.err).toContain('have no change between them, so there is nothing to review.');
    const unknown = await review(dir, [
      '--git-dir',
      gitDir,
      '--base',
      'nope',
      '--head',
      head,
      ...subject,
    ]);
    expect(unknown.code).toBe(1);
    expect(unknown.err).toContain('names no commit');
    const usage = await review(dir, args);
    expect(usage.code).toBe(2);
    expect(usage.err).toContain('Usage: review-diff');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
