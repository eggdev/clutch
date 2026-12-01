import { expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { refusal, slug, strip } from '@tools/kickoff-strip';
import { inRepo } from '@tools/testing/in-repo';

const filesList = `version: 1
files: []
strip:
  remove:
    - .clutch/PLAN.md
    - factory/benchmarks/
  empty:
    - .clutch/issues/
    - .clutch/friction.jsonl
    - .changeset/
  config:
    - fleet
    - automerge.owner
`;

const clutchYaml = `# How this repository adopts Clutch.
template:
  repo: eggdev/clutch
automerge:
  mode: on
  # The owner's approval.
  owner: eggdev
waiver: { status: waived, reason: Later. }
# The repositories that the digest reads.
fleet:
  - repo: eggdev/clutch
    ref: main
`;

const template = {
  'KICKOFF.md': '# Kickoff\n',
  'clutch.files.yaml': filesList,
  'clutch.yaml': clutchYaml,
  '.clutch/PLAN.md': '# Plan\n',
  '.clutch/README.md': '# Tracker\n',
  '.clutch/friction.jsonl': '{"what":"slow"}\n',
  '.clutch/issues/CL-001.md': '# CL-001\n',
  '.clutch/issues/CL-002.md': '# CL-002\n',
  '.changeset/README.md': '# Changesets\n',
  '.changeset/clutch-cl-001.md': "---\n'clutch': patch\n---\n",
  'factory/benchmarks/suite.yaml': 'commit: abc\n',
  'factory/models.yaml': 'models: []\n',
  'docs/contributing/review.md':
    'Because: [CL-001](../../.clutch/issues/CL-001.md#goal) and [tracker](../../.clutch/README.md).\n',
};

test('strip removes, empties and relinks Clutch records, and a second run changes nothing', async () => {
  await inRepo(template, async (root) => {
    const first = await strip(root);
    expect(first.removed).toEqual([
      '.clutch/PLAN.md',
      'factory/benchmarks/',
      '.clutch/issues/CL-001.md',
      '.clutch/issues/CL-002.md',
      '.changeset/clutch-cl-001.md',
    ]);
    expect(first.relinked).toEqual(['docs/contributing/review.md']);
    expect(await readdir(path.join(root, '.clutch/issues'))).toEqual(['.gitkeep']);
    expect(await readdir(path.join(root, '.changeset'))).toEqual(['README.md']);
    expect(await readFile(path.join(root, '.clutch/friction.jsonl'), 'utf-8')).toBe('');
    expect(existsSync(path.join(root, 'factory/models.yaml'))).toBe(true);
    expect(await readFile(path.join(root, 'docs/contributing/review.md'), 'utf-8')).toBe(
      'Because: [CL-001](https://github.com/eggdev/clutch/blob/main/.clutch/issues/CL-001.md#goal) and [tracker](../../.clutch/README.md).\n',
    );
    expect(await readFile(path.join(root, 'clutch.yaml'), 'utf-8'))
      .toBe(`# How this repository adopts Clutch.
template:
  repo: eggdev/clutch
automerge:
  mode: on
waiver: { status: waived, reason: Later. }
`);

    expect(await strip(root)).toEqual({ removed: [], emptied: [], relinked: [] });
  });
});

test('the strip refuses in Clutch itself, after an install and after kickoff', async () => {
  await inRepo(template, async (root) => {
    expect(await refusal(root, 'git@github.com:eggdev/clutch.git\n')).toContain('eggdev/clutch');
    expect(await refusal(root, 'https://github.com/eggdev/clutch')).toContain('eggdev/clutch');
    expect(await refusal(root, 'https://github.com/acme/shop.git')).toBeNull();
    expect(await refusal(root, null)).toBeNull();
  });
  await inRepo({ ...template, '.template-install/manifest.json': '{}' }, async (root) => {
    expect(await refusal(root, null)).toContain('installer');
  });
  const { 'KICKOFF.md': _, ...done } = template;
  await inRepo(done, async (root) => {
    expect(await refusal(root, null)).toContain('kickoff is done');
  });
});

test('slug reads owner and name from https and ssh remotes', () => {
  expect(slug('https://github.com/acme/shop.git\n')).toBe('acme/shop');
  expect(slug('git@github.com:acme/shop.git')).toBe('acme/shop');
});
