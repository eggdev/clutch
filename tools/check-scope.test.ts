import { afterEach, beforeEach, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import * as CheckScope from '@tools/check-scope';
import * as Validate from '@tools/validate';

let root = '';

function git(...args: string[]) {
  const run = Bun.spawnSync(['git', '-C', root, ...args]);
  if (run.exitCode !== 0) {
    throw new Error(run.stderr.toString());
  }
  return run.stdout.toString().trim();
}

async function write(file: string, content: string) {
  await mkdir(path.join(root, path.dirname(file)), { recursive: true });
  await writeFile(path.join(root, file), content);
}

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'scope-'));
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  await write('a.txt', 'one\n');
  git('add', '-A');
  git('commit', '-qm', 'base');
});
afterEach(() => rm(root, { recursive: true, force: true }));

const limits = { max: 5, exclude: ['gen/**'] };

test('a PR compares its own head with its own base', async () => {
  await write('b.txt', 'x\n'.repeat(6));
  git('add', '-A');
  git('commit', '-qm', 'big');
  const base = git('rev-parse', 'HEAD');
  await write('c.txt', 'y\n');
  git('add', '-A');
  git('commit', '-qm', 'small');
  expect(CheckScope.checkScope(root, base, limits, git('rev-parse', 'HEAD'))).toEqual([]);
});

test('a change over the limit fails, and excluded files do not count', async () => {
  await write('b.txt', 'x\n'.repeat(6));
  await write('gen/c.txt', 'x\n'.repeat(50));
  git('add', '-A');
  expect(CheckScope.checkScope(root, 'HEAD', limits)).toEqual([
    'The PR adds 6 lines, over the limit of 5. Split it.',
  ]);
  git('rm', '-q', '--cached', 'b.txt');
  await rm(path.join(root, 'b.txt'));
  expect(CheckScope.checkScope(root, 'HEAD', limits)).toEqual([]);
});

test('the generated snapshot of a migration does not count, and its SQL does', async () => {
  await write('packages/x/repo/migrations/1_init/snapshot.json', '{}\n'.repeat(50));
  await write('packages/x/repo/migrations/1_init/migration.sql', 'select 1;\n'.repeat(5));
  git('add', '-A');
  expect(CheckScope.checkScope(root, 'HEAD', limits)).toEqual([]);
  await write('packages/x/repo/migrations/1_init/migration.sql', 'select 1;\n'.repeat(6));
  git('add', '-A');
  expect(CheckScope.checkScope(root, 'HEAD', limits)).toEqual([
    'The PR adds 6 lines, over the limit of 5. Split it.',
  ]);
});

test('a new screen needs an issue that states hand_test', async () => {
  await write('KICKOFF.md', '# Kickoff\n');
  git('add', '-A');
  git('commit', '-qm', 'kickoff');
  await write('features/a/web/x.tsx', 'x\n');
  git('add', '-A');
  expect(CheckScope.checkScope(root, 'HEAD', limits)[0]).toContain('hand_test');
  await write('.clutch/issues/CL-1.md', '---\nhand_test: no\n---\n');
  git('add', '-A');
  expect(CheckScope.checkScope(root, 'HEAD', limits)).toEqual([]);
});

test('after kickoff, a new feature needs an issue with a goal from project intent', async () => {
  await write(
    'docs/contributing/project-intent.md',
    '| Teams | Share notes with a client |\nPlain prose here.\n',
  );
  git('add', '-A');
  git('commit', '-qm', 'intent');
  await write('features/b/x.ts', 'x\n');
  git('add', '-A');
  expect(CheckScope.checkScope(root, 'HEAD', limits)[0]).toContain('goal:');
  await write('.clutch/issues/CL-2.md', '---\ngoal: Share notes with a client\n---\n');
  git('add', '-A');
  expect(CheckScope.checkScope(root, 'HEAD', limits)).toEqual([]);
  await write('.clutch/issues/CL-2.md', '---\ngoal: Win a prize\n---\n');
  git('add', '-A');
  expect(CheckScope.checkScope(root, 'HEAD', limits)[0]).toContain('goal:');
});

test('a hand_test line in the body of an issue does not count', async () => {
  await write('KICKOFF.md', '# Kickoff\n');
  git('add', '-A');
  git('commit', '-qm', 'kickoff');
  await write('features/a/web/x.tsx', 'x\n');
  await write('.clutch/issues/CL-1.md', '---\nid: CL-1\n---\n\nhand_test: yes\n');
  git('add', '-A');
  const errors = CheckScope.checkScope(root, 'HEAD', { ...limits, max: 100 });
  expect(errors).toHaveLength(1);
  expect(errors[0]).toContain('hand_test');
});

const quote = (list: string[]) => list.map((target) => `'${target}'`).join(', ');

/** Writes the lists. Each target runs `bun tools/<script>.ts`, by default its own name. */
async function lists(checks: string[], observed: string[], scripts = {}) {
  const command = (target: string) => ({
    options: { command: `bun tools/${(scripts as Record<string, string>)[target] ?? target}.ts` },
  });
  const targets = Object.fromEntries([...checks, ...observed].map((t) => [t, command(t)]));
  await write(
    'package.json',
    JSON.stringify({ nx: { targets: { ...targets, checks: { dependsOn: checks } } } }),
  );
  await write(
    'tools/validate.ts',
    `export const validateTargets = ['checks'];\nexport const observedTargets: Array<string> = [${quote(observed)}];\n`,
  );
}

function commit(message: string) {
  git('add', '-A');
  git('commit', '-qm', message);
}

const scope = () => CheckScope.checkScope(root, 'HEAD', { max: 100, exclude: [] });

const unobserved = (target: string) =>
  `The PR adds ${target} to a blocking list, and the base does not observe it. Add it to observedTargets in tools/validate.ts first. Only a rename that keeps the command of the old target skips that step. A split or a replacement does not.`;

test('a new blocking target fails unless the base observes it', async () => {
  await lists(['check-old'], []);
  commit('lists');
  await lists(['check-old', 'check-new'], []);
  expect(scope()).toEqual([unobserved('check-new')]);

  await lists(['check-old'], ['check-new']);
  commit('observe');
  await lists(['check-old', 'check-new'], []);
  expect(scope()).toEqual([]);
});

test('only a rename that keeps the command skips observe mode', async () => {
  await lists(['check-old'], []);
  commit('lists');
  await lists(['check-renamed'], [], { 'check-renamed': 'check-old' });
  expect(scope()).toEqual([]);
  await lists(['check-new'], []);
  expect(scope()).toEqual([unobserved('check-new')]);
  await lists(['check-a', 'check-b'], [], { 'check-a': 'check-old' });
  expect(scope()).toEqual([unobserved('check-b')]);
  await lists(['check-new'], ['check-old']);
  expect(scope()).toEqual([unobserved('check-new')]);
});

test('a blocking list that the head cannot read is a problem', async () => {
  await lists(['check-old'], []);
  commit('lists');
  await write('tools/validate.ts', 'const list = [];\nexport const validateTargets = list;\n');
  expect(scope()).toEqual([
    'check-scope cannot read validateTargets in tools/validate.ts at the head, so it cannot check new blocking targets. Write it as an array of strings.',
  ]);
});

test('the source reader skips comments and matches the exact name', () => {
  const source = [
    "export const validateTargetsOld = ['wrong'];",
    "/* export const validateTargets = ['commented']; */",
    'export const validateTargets: Array<string> = [ // a list ] with a bracket',
    "  'typecheck', /* ] */",
    "  'https://example.com', // keep",
    '];',
  ].join('\n');
  expect(CheckScope.sourceList(source, 'validateTargets')).toEqual([
    'typecheck',
    'https://example.com',
  ]);
  expect(
    CheckScope.sourceList('export const validateTargets = list;', 'validateTargets'),
  ).toBeNull();
});

test('the source reader finds the lists of tools/validate.ts', () => {
  const source = readFileSync(path.join(import.meta.dir, 'validate.ts'), 'utf-8');
  expect(CheckScope.sourceList(source, 'validateTargets')).toEqual(Validate.validateTargets);
  expect(CheckScope.sourceList(source, 'observedTargets')).toEqual(Validate.observedTargets);
});

test('size exceptions are confined to the approved repository and PR', () => {
  const config = {
    max: 5,
    exceptions: [
      { repository: 'acme/starter', pr: 356, max: 30, reason: 'Owner approved migration' },
    ],
  };
  expect(CheckScope.sizeLimit(config, 'acme/starter', '356')).toBe(30);
  expect(CheckScope.sizeLimit(config, 'acme/starter', '357')).toBe(5);
  expect(CheckScope.sizeLimit(config, 'other/starter', '356')).toBe(5);
  const missing: { repository?: string; pr?: string } = {};
  expect(CheckScope.sizeLimit(config, missing.repository, missing.pr)).toBe(5);
  expect(CheckScope.sizeLimit(undefined, 'acme/starter', '356')).toBe(1000);
  expect(
    CheckScope.sizeLimit(
      { ...config, exceptions: [{ repository: 'acme/starter', pr: 356, max: 30, reason: ' ' }] },
      'acme/starter',
      '356',
    ),
  ).toBe(5);
});

/** The design-system bundle rule of this repository's clutch.yaml, as the check reads it. */
const bundle = {
  max: 1000,
  path_limits: [
    {
      max: 4000,
      paths: [
        'packages/design-system/**',
        'apps/web/src/gallery*',
        '.changeset/**',
        '.clutch/issues/**',
      ],
      reason: 'The owner bundles 3 to 5 design-system conversion blocks per PR.',
    },
  ],
};

test('a PR whose every file is in a path limit takes its maximum, and any other file keeps the default', () => {
  const ds = ['packages/design-system/ui/web/card.tsx', 'apps/web/src/gallery-card.test.ts'];
  expect(
    CheckScope.sizeLimit(bundle, 'acme/shop', '9', [
      ...ds,
      '.changeset/x.md',
      '.clutch/issues/CL-1.md',
    ]),
  ).toBe(4000);
  // A generated or skipped file, such as the tracker or a lockfile, never breaks the bundle.
  expect(
    CheckScope.sizeLimit(bundle, 'acme/shop', '9', [...ds, '.clutch/TRACKER.md', 'bun.lock']),
  ).toBe(4000);
  expect(CheckScope.sizeLimit(bundle, 'acme/shop', '9', [...ds, 'tools/check-scope.ts'])).toBe(
    1000,
  );
  expect(CheckScope.sizeLimit(bundle, 'acme/shop', '9', ['bun.lock'])).toBe(1000);
  expect(CheckScope.sizeLimit(bundle, 'acme/shop', '9', [])).toBe(1000);
  // An owner's exception for the PR still wins, and a rule without a reason never applies.
  const excepted = {
    ...bundle,
    exceptions: [{ repository: 'acme/shop', pr: 9, max: 9000, reason: 'r' }],
  };
  expect(CheckScope.sizeLimit(excepted, 'acme/shop', '9', ds)).toBe(9000);
  const reasonless = { ...bundle, path_limits: [{ ...bundle.path_limits[0], reason: ' ' }] };
  expect(CheckScope.sizeLimit(reasonless as typeof bundle, 'acme/shop', '9', ds)).toBe(1000);
});

/** A limit of 5 lines, or 10 for a PR inside packages/design-system. */
const scopedMax = (files: ReadonlyArray<string>) =>
  CheckScope.sizeLimit(
    { max: 5, path_limits: [{ max: 10, paths: ['packages/design-system/**'], reason: 'r' }] },
    'a/b',
    '1',
    files,
  );

test('the check counts a bundle against its path limit and a mixed PR against the default', async () => {
  await write('packages/design-system/ui/card.tsx', 'x\n'.repeat(8));
  git('add', '-A');
  git('commit', '-qm', 'card');
  expect(CheckScope.checkScope(root, 'HEAD~1', { max: scopedMax, exclude: [] })).toEqual([]);
  await write('tools/x.ts', 'y\n');
  git('add', '-A');
  git('commit', '-qm', 'tool');
  expect(CheckScope.checkScope(root, 'HEAD~2', { max: scopedMax, exclude: [] })).toEqual([
    'The PR adds 9 lines, over the limit of 5. Split it.',
  ]);
});

test('new web and native views require hand_test', async () => {
  await write('KICKOFF.md', '# Kickoff\n');
  commit('kickoff');
  for (const platform of ['web', 'native']) {
    await write(`features/a/${platform}/view.ts`, 'view\n');
    git('add', '-A');
    expect(CheckScope.checkScope(root, 'HEAD', limits)[0]).toContain('hand_test');
    git('rm', '-f', `features/a/${platform}/view.ts`);
  }
});

test('deletions do not consume the addition budget', async () => {
  await write('a.txt', 'old\n'.repeat(50));
  commit('large base');
  await write('a.txt', 'new\n'.repeat(5));
  expect(CheckScope.checkScope(root, 'HEAD', limits)).toEqual([]);
  await write('a.txt', 'new\n'.repeat(6));
  expect(CheckScope.checkScope(root, 'HEAD', limits)[0]).toContain('adds 6 lines');
  git('rm', '-f', 'a.txt');
  expect(CheckScope.checkScope(root, 'HEAD', limits)).toEqual([]);
});

test('the generated design files that clutch.yaml excludes do not count, wherever they sit', async () => {
  const design = {
    max: 5,
    exclude: [
      '.clutch/design-system.json',
      '.clutch/design-baseline.json',
      'packages/design-system/ui/theme-roles.json',
      'packages/design-system/ui/native/styles/**',
    ],
  };
  await write('.clutch/design-system.json', '{}\n'.repeat(50));
  await write('.clutch/design-baseline.json', '{}\n'.repeat(50));
  await write('packages/design-system/ui/theme-roles.json', '{}\n'.repeat(50));
  await write('packages/design-system/ui/native/styles/button.ts', 'x\n'.repeat(50));
  await write('tools/check.ts', 'x\n'.repeat(5));
  git('add', '-A');
  expect(CheckScope.checkScope(root, 'HEAD', design)).toEqual([]);
  await write('tools/check.ts', 'x\n'.repeat(6));
  git('add', '-A');
  expect(CheckScope.checkScope(root, 'HEAD', design)).toEqual([
    'The PR adds 6 lines, over the limit of 5. Split it.',
  ]);
});
