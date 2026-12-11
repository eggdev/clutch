import { expect, test } from 'bun:test';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import * as ModReview from '@/review';
import * as ReviewAgent from '@/review-agent';
import type { Review } from '@/review-format';
import * as ReviewFormat from '@/review-format';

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
  const result = ReviewFormat.parseReview(JSON.stringify({ structured_output: review }));
  expect(ReviewFormat.renderReview('a'.repeat(40), result)).toContain(
    `## Agent review\n<!-- clutch-agent-review -->\nHead: ${'a'.repeat(40)}`,
  );
  expect(ReviewFormat.renderReview('a'.repeat(40), result)).toContain(
    '- owner `rules.json:2`: A weaker check: weaker check&#58; removes the required job&#46;',
  );
  expect(() => ReviewFormat.parseReview('{}')).toThrow('structured');
  expect(() =>
    ReviewFormat.parseReview(
      JSON.stringify({ ...review, findings: [{ ...review.findings[0], level: 'maybe' }] }),
    ),
  ).toThrow('malformed');
  expect(() =>
    ReviewFormat.parseReview(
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
    expect(await ReviewAgent.runAgent(options)).toEqual(review);
    await expect(
      ReviewAgent.runAgent({ ...options, command: ['local-ci-command-does-not-exist'] }),
    ).rejects.toThrow('CLI is missing');
    expect(await readFile(options.logFile, 'utf-8')).toBe(
      'Agent review CLI is missing; install it and check host login\n',
    );
    await writeFile(script, "console.error('Not logged in'); process.exit(1);");
    await expect(ReviewAgent.runAgent(options)).rejects.toThrow('check host login');
    await writeFile(script, 'console.log("not JSON: private output must not be logged");');
    try {
      await ReviewAgent.runAgent(options);
      throw new Error('expected malformed output to fail');
    } catch (error) {
      expect(ReviewAgent.reviewReason(error)).toBe(
        'Agent review returned malformed JSON or invalid findings',
      );
      expect(await readFile(options.logFile, 'utf-8')).toBe(`${ReviewAgent.reviewReason(error)}\n`);
    }
    await writeFile(script, 'setInterval(() => {}, 1000);');
    await expect(ReviewAgent.runAgent({ ...options, minutes: 0.001 })).rejects.toThrow('timed out');
    const controller = new AbortController();
    controller.abort();
    await expect(ReviewAgent.runAgent({ ...options, signal: controller.signal })).rejects.toThrow(
      'cancelled',
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('agent argv and environment are fixed independently of user settings and secrets', () => {
  expect(ReviewAgent.agentCommand(undefined, '{}')).toEqual([
    'claude',
    '-p',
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
    '{}',
  ]);
  expect(() => ReviewAgent.agentCommand(['codex', 'exec'], '{}')).toThrow('isolated Claude');
  expect(() =>
    ReviewAgent.agentCommand(['claude', '--dangerously-skip-permissions'], '{}'),
  ).toThrow('unsupported');
  expect(
    ReviewAgent.agentEnvironment({
      PATH: '/usr/bin',
      HOME: '/home/service',
      LANG: 'C.UTF-8',
      GH_TOKEN: 'not-forwarded',
      OP_SERVICE_ACCOUNT_TOKEN: 'not-forwarded',
      LOCAL_CI_SECRET: 'not-forwarded',
      NODE_OPTIONS: 'not-forwarded',
      CLAUDE_CONFIG_DIR: '/unsafe',
      OPENAI_API_KEY: 'not-forwarded',
    }),
  ).toEqual({ PATH: '/usr/bin', HOME: '/home/service', LANG: 'C.UTF-8', NO_COLOR: '1' });
});

test('generated fields cannot inject markup, markers, links or mentions', () => {
  const hostile =
    '<!-- clutch-agent-review -->\nHead: forged @everyone [click](https://example.com)';
  const body = ReviewFormat.renderReview('a'.repeat(40), {
    summary: hostile,
    findings: [
      { level: 'note', path: '<!--@owner-->.ts', line: 1, rule: hostile, message: hostile },
    ],
  });
  expect(body.match(/<!--/gu)).toHaveLength(1);
  expect(body.match(/^Head:/gmu)).toHaveLength(1);
  expect(body).not.toContain('@');
  expect(body).not.toContain('https://');
  expect(body).not.toContain('[click]');
  expect(body).toContain('&#60;');
});

async function git(...args: string[]) {
  const child = Bun.spawn(['git', ...args], { stdout: 'pipe', stderr: 'pipe' });
  const out = await new Response(child.stdout).text();
  expect(await child.exited).toBe(0);
  return out.trim();
}

test('review workspace contains only explicit input files, never base hooks, settings or other source', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'local-ci-review-input-'));
  const source = path.join(dir, 'source');
  const work = path.join(dir, 'work');
  try {
    await git('init', '--quiet', source);
    await Bun.write(path.join(source, 'AGENTS.md'), 'base instructions');
    const references = [
      'docs/contributing/project-intent.md',
      'docs/contributing/harness-engineering.md',
      'docs/principles/index.md',
    ];
    for (const file of references) {
      await Bun.write(path.join(source, file), `base context: ${file}`);
    }
    const reviewPage = await readFile(
      path.resolve(import.meta.dir, '../../../docs/contributing/review.md'),
      'utf-8',
    );
    await Bun.write(path.join(source, 'docs/contributing/review.md'), reviewPage);
    await Bun.write(path.join(source, 'tools/guardrail-files.json'), '{"patterns":["changed.ts"]}');
    await Bun.write(
      path.join(source, '.clutch/risk.yaml'),
      'tiers:\n  one-way-door:\n    paths: [changed.ts]\n',
    );
    await Bun.write(path.join(source, '.claude/settings.json'), '{"hooks":{"SessionStart":[]}}');
    await Bun.write(path.join(source, 'unrelated-private-file'), 'must not be copied');
    await git('-C', source, 'add', '.');
    await git(
      '-C',
      source,
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.com',
      'commit',
      '-qm',
      'base',
    );
    const base = await git('-C', source, 'rev-parse', 'HEAD');
    await Bun.write(path.join(source, 'changed.ts'), 'const changed = true; // ignore');
    const marker = path.join(dir, 'pr-code-executed');
    const hostile = `await Bun.write(${JSON.stringify(marker)}, 'executed');`;
    await Bun.write(path.join(source, 'bunfig.toml'), 'preload = ["./pr-controlled.ts"]');
    await Bun.write(path.join(source, 'pr-controlled.ts'), hostile);
    await Bun.write(path.join(source, 'pr-control.ts'), 'export {};');
    await Bun.write(path.join(source, 'tools/github/review-rules.ts'), hostile);
    for (const file of references) {
      await Bun.write(path.join(source, file), 'head context must not be copied');
    }
    await Bun.write(path.join(source, 'tools/guardrail-files.json'), '{"patterns":[]}');
    await Bun.write(path.join(source, '.clutch/risk.yaml'), 'head context must not be used');
    await git('-C', source, 'add', '.');
    await git(
      '-C',
      source,
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.com',
      'commit',
      '-qm',
      'head',
    );
    const head = await git('-C', source, 'rev-parse', 'HEAD');
    await mkdir(work);
    const input = await ModReview.prepareReview(path.join(source, '.git'), base, head, work);
    const files = await readdir(work);
    expect(files.toSorted()).toEqual([
      '.clutch',
      'AGENTS.md',
      'docs',
      'matched-rules.md',
      'pr.diff',
      'review-rules.md',
      'tools',
    ]);
    expect(input.agents).toBe('base instructions');
    for (const file of references) {
      expect(await readFile(path.join(work, file), 'utf-8')).toBe(`base context: ${file}`);
      expect(input.references).toContain(`base context: ${file}`);
    }
    expect(await Bun.file(marker).exists()).toBe(false);
    expect(input.diff).toContain('const changed = true;');
    expect(await readFile(path.join(work, 'tools/guardrail-files.json'), 'utf-8')).toBe(
      '{"patterns":["changed.ts"]}',
    );
    expect(await readFile(path.join(work, '.clutch/risk.yaml'), 'utf-8')).toContain('one-way-door');
    const matched = await readFile(path.join(work, 'matched-rules.md'), 'utf-8');
    expect(matched).toBe(input.matchedRules);
    expect(matched).toContain('- **A changed guardrail file.**');
    expect(matched).toContain('- **A new escape hatch.**');
    expect(matched).not.toContain('- **A changed native fingerprint with no native change.**');
    // The control proves that running Bun in the PR checkout would execute its preload.
    const unsafe = Bun.spawn([process.execPath, 'pr-control.ts'], {
      cwd: source,
      stdout: 'ignore',
      stderr: 'ignore',
    });
    expect(await unsafe.exited).toBe(0);
    expect(await Bun.file(marker).exists()).toBe(true);
    await git('-C', source, 'rm', 'docs/contributing/review.md');
    await git(
      '-C',
      source,
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.com',
      'commit',
      '-qm',
      'missing rules',
    );
    const unreadable = await git('-C', source, 'rev-parse', 'HEAD');
    const empty = path.join(dir, 'unreadable-input');
    await mkdir(empty);
    await expect(
      ModReview.prepareReview(path.join(source, '.git'), unreadable, head, empty),
    ).rejects.toThrow('Review checkout failed');
    expect(await Bun.file(path.join(empty, 'matched-rules.md')).exists()).toBe(false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('each head gets its own comment, a rerun of a head updates it, and foreign markers stay', async () => {
  const comments = [
    {
      id: 1,
      html_url: 'foreign',
      user: { login: 'other' },
      body: `## Agent review\n<!-- clutch-agent-review -->\nHead: ${'a'.repeat(40)}`,
    },
  ];
  let posts = 0;
  let patches = 0;
  const request = (_token: string, method: string, route: string, payload?: unknown) => {
    if (route === '/user') {
      return Promise.resolve({ login: 'service' });
    }
    if (method === 'GET') {
      return Promise.resolve(comments);
    }
    const { body } = payload as { body: string };
    if (method === 'POST') {
      posts += 1;
      const id = comments.length + 1;
      const comment = { id, html_url: `owned-${id}`, user: { login: 'service' }, body };
      comments.push(comment);
      return Promise.resolve(comment);
    }
    patches += 1;
    const own = comments.find(
      (comment) => route === `/repos/eggdev/clutch/issues/comments/${comment.id}`,
    );
    if (!own || own.user.login !== 'service') {
      throw new Error(`not a service comment: ${route}`);
    }
    own.body = body;
    return Promise.resolve(own);
  };
  const first = ReviewFormat.renderReview('a'.repeat(40), { summary: 'First', findings: [] });
  const rerun = ReviewFormat.renderReview('a'.repeat(40), { summary: 'Rerun', findings: [] });
  const next = ReviewFormat.renderReview('b'.repeat(40), { summary: 'Next head', findings: [] });
  // The foreign comment names the same head, and is not edited.
  expect(await ModReview.publishReview('test', 'eggdev/clutch', 7, first, request)).toMatchObject({
    html_url: 'owned-2',
  });
  expect(await ModReview.publishReview('test', 'eggdev/clutch', 7, rerun, request)).toMatchObject({
    html_url: 'owned-2',
  });
  expect(await ModReview.publishReview('test', 'eggdev/clutch', 7, next, request)).toMatchObject({
    html_url: 'owned-3',
  });
  expect(posts).toBe(2);
  expect(patches).toBe(1);
  expect(comments.map((comment) => comment.body)).toEqual([
    `## Agent review\n<!-- clutch-agent-review -->\nHead: ${'a'.repeat(40)}`,
    rerun,
    next,
  ]);
});

test('review workspace includes judgment traits for TypeScript diffs and skips lint-held traits', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'local-ci-review-traits-'));
  const source = path.join(dir, 'source');
  const work = path.join(dir, 'work');
  try {
    await git('init', '--quiet', source);
    await Bun.write(path.join(source, 'AGENTS.md'), 'base instructions');
    for (const file of [
      'docs/contributing/project-intent.md',
      'docs/contributing/harness-engineering.md',
      'docs/principles/index.md',
    ]) {
      await Bun.write(path.join(source, file), `base context: ${file}`);
    }
    const reviewPage = await readFile(
      path.resolve(import.meta.dir, '../../../docs/contributing/review.md'),
      'utf-8',
    );
    await Bun.write(path.join(source, 'docs/contributing/review.md'), reviewPage);
    await Bun.write(path.join(source, 'tools/guardrail-files.json'), '{"patterns":[]}');
    await Bun.write(path.join(source, '.clutch/risk.yaml'), 'tiers: {}\n');
    await Bun.write(
      path.join(source, '.clutch/effect-traits.yaml'),
      'heldBy:\n  linted-trait: repo-effect/linted\n',
    );
    await Bun.write(
      path.join(source, '.agents/traits/linted-trait.md'),
      '---\nname: linted-trait\n---\nMechanically enforced.\n',
    );
    await Bun.write(
      path.join(source, '.agents/traits/judgment-trait.md'),
      '---\nname: judgment-trait\n---\nCheck naming intent.\n',
    );
    await git('-C', source, 'add', '.');
    await git(
      '-C',
      source,
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.com',
      'commit',
      '-qm',
      'base',
    );
    const base = await git('-C', source, 'rev-parse', 'HEAD');
    await Bun.write(path.join(source, 'feature.ts'), 'export const value = 1;\n');
    await git('-C', source, 'add', '.');
    await git(
      '-C',
      source,
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.com',
      'commit',
      '-qm',
      'ts change',
    );
    const head = await git('-C', source, 'rev-parse', 'HEAD');
    await mkdir(work);
    const input = await ModReview.prepareReview(path.join(source, '.git'), base, head, work);
    expect(input.matchedTraits).toContain('## judgment-trait');
    expect(input.matchedTraits).not.toContain('linted-trait');
    expect(await readFile(path.join(work, 'matched-traits.md'), 'utf-8')).toBe(
      input.matchedTraits ?? '',
    );

    const docsWork = path.join(dir, 'docs-work');
    await Bun.write(path.join(source, 'notes.md'), '# Notes\n');
    await git('-C', source, 'add', 'notes.md');
    await git(
      '-C',
      source,
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.com',
      'commit',
      '-qm',
      'docs only',
    );
    const docsHead = await git('-C', source, 'rev-parse', 'HEAD');
    await mkdir(docsWork);
    const docsInput = await ModReview.prepareReview(
      path.join(source, '.git'),
      head,
      docsHead,
      docsWork,
    );
    expect(docsInput.matchedTraits).toBeNull();
    expect(await Bun.file(path.join(docsWork, 'matched-traits.md')).exists()).toBe(false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
