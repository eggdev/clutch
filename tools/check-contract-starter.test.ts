import { afterAll, expect, test } from 'bun:test';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { checkContract, writeSnapshot } from '@tools/check-contract';

/**
 * The contract check against the root commit of a template copy: the base is
 * the template's starter, so replacing it breaks nothing. See `starterAt` in
 * tools/kickoff-strip.ts.
 */
const root = path.resolve(import.meta.dir, '..');
const scratch: Array<string> = [];

afterAll(async () => {
  await Promise.all(scratch.map((folder) => rm(folder, { recursive: true, force: true })));
});

/** A scratch repository inside `.data/`, so its contract files read the real contract engine. */
async function repository(files: Record<string, string>): Promise<string> {
  await mkdir(path.join(root, '.data'), { recursive: true });
  const folder = await mkdtemp(path.join(root, '.data', 'contract-starter-'));
  scratch.push(folder);
  for (const [name, source] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(folder, name)), { recursive: true });
    await writeFile(path.join(folder, name), source);
  }
  return folder;
}

const here = { engineRoot: root, baseCommit: null };

const proven = {
  'packages/billing/runtime/contract-claims.test.ts':
    "import { proveClaims } from '@repo/sync/testing/claims';\nproveClaims(billingClient);\n",
};

const billing = (command: string) => `
import { command } from '@repo/sync/contract/command';
import { defineContract } from '@repo/sync/contract/define';

export const pay = command('${command}', {
  input: { id: 'string' },
  waits: 'server',
  access: 'organization',
  refuses: [],
  tool: 'none',
});
export const billingContract = defineContract('billing', {
  records: [],
  commands: [pay],
  loads: [],
});
`;

/** Runs git in `folder`, and gives its output. */
function git(folder: string, ...args: Array<string>) {
  const run = Bun.spawnSync([
    'git',
    '-C',
    folder,
    '-c',
    'user.name=t',
    '-c',
    'user.email=t@t',
    ...args,
  ]);
  if (run.exitCode !== 0) {
    throw new Error(`git ${args.join(' ')}: ${run.stderr}`);
  }
  return run.stdout.toString().trim();
}

test("replacing the template's starter breaks nothing on its root commit, and a later base keeps the check", async () => {
  const folder = await repository({
    'KICKOFF.md': '# Kickoff\n',
    'clutch.yaml': 'template:\n  repo: eggdev/clutch\n',
    'packages/billing/contract/billing.ts': billing('billing/pay'),
    ...proven,
  });
  git(folder, 'init', '--quiet');
  expect(await writeSnapshot(folder, false, here)).toEqual([]);
  git(folder, 'add', '--all');
  git(folder, 'commit', '--quiet', '--message', 'The template copy');
  const starter = { engineRoot: root, baseCommit: git(folder, 'rev-parse', 'HEAD') };
  // A new path, since a module loads once for each path. The command billing/pay is gone.
  await rm(path.join(folder, 'packages/billing/contract/billing.ts'));
  await writeFile(
    path.join(folder, 'packages/billing/contract/charge.ts'),
    billing('billing/charge'),
  );
  await rm(path.join(folder, 'KICKOFF.md'));
  expect(await writeSnapshot(folder, false, starter)).toEqual([]);
  const written = JSON.parse(await readFile(path.join(folder, 'contract.json'), 'utf-8'));
  expect([written.since, written.breaks]).toEqual([null, []]);
  expect(await checkContract(folder, starter)).toEqual([]);
  // A base with a parent, which still has KICKOFF.md: a product that added it back, an installed
  // project that lost its manifest, or Clutch and its forks. Its contract is a product's, so the
  // removal is a break.
  git(folder, 'commit', '--quiet', '--allow-empty', '--message', 'A later commit');
  const later = { engineRoot: root, baseCommit: git(folder, 'rev-parse', 'HEAD') };
  const findings = await checkContract(folder, later);
  expect(findings.map((finding) => finding.id)).toEqual([
    'check-contract/one-way-change-not-named',
  ]);
});
