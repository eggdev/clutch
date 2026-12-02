import { afterEach, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { checkProofManifest, parseProofManifest } from '@tools/check-proofs';

const scratchDirs: Array<string> = [];

function makeScratch() {
  const dir = mkdtempSync(path.join(tmpdir(), 'clutch-proofs-'));
  scratchDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of scratchDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('checkProofManifest', () => {
  test('parses non-empty paths and ignores comments and timeout arguments', () => {
    const parsed = parseProofManifest(
      ['# comment', '', 'factory/workflows/review.machine.ts 120 --isolate-assertions'].join('\n'),
    );
    expect(parsed).toEqual(['factory/workflows/review.machine.ts']);
  });

  test('passes when every manifest entry is a *.machine.ts with sibling proof files', () => {
    const root = makeScratch();
    mkdirSync(path.join(root, 'factory/workflows'), { recursive: true });
    writeFileSync(
      path.join(root, 'LemmaScript-files.txt'),
      'factory/workflows/review.machine.ts\n',
    );
    writeFileSync(path.join(root, 'factory/workflows/review.machine.ts'), 'export const x = 1;\n');
    writeFileSync(path.join(root, 'factory/workflows/review.machine.dfy'), '// proof\n');
    writeFileSync(path.join(root, 'factory/workflows/review.machine.dfy.gen'), '// gen\n');

    expect(checkProofManifest(root)).toEqual([]);
  });

  test('rejects non-machine files and missing proof artifacts', () => {
    const root = makeScratch();
    mkdirSync(path.join(root, 'packages/notes/contract'), { recursive: true });
    mkdirSync(path.join(root, 'factory/workflows'), { recursive: true });
    writeFileSync(
      path.join(root, 'LemmaScript-files.txt'),
      ['packages/notes/contract/crud.ts', 'factory/workflows/plan.machine.ts'].join('\n'),
    );
    writeFileSync(path.join(root, 'packages/notes/contract/crud.ts'), 'export const a = 1;\n');
    writeFileSync(path.join(root, 'factory/workflows/plan.machine.ts'), 'export const b = 1;\n');

    const problems = checkProofManifest(root);
    expect(problems.some((line) => line.includes('does not end with .machine.ts'))).toBe(true);
    expect(problems.some((line) => line.includes('plan.machine.dfy'))).toBe(true);
    expect(problems.some((line) => line.includes('plan.machine.dfy.gen'))).toBe(true);
  });
});
