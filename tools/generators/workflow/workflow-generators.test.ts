import { afterEach, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { addWorkflowStep } from '@tools/generators/workflow-step/generator.ts';
import { addWorkflow } from '@tools/generators/workflow/generator.ts';
import { parseWorkflowConfigSource } from '@tools/generators/workflow/render.ts';

const scratchDirs: Array<string> = [];

function makeScratch() {
  const dir = mkdtempSync(path.join(tmpdir(), 'clutch-wf-gen-'));
  scratchDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of scratchDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('workflow and workflow-step generators', () => {
  test('addWorkflow scaffolds a verified machine and registers it in LemmaScript-files.txt', () => {
    const tree = createTreeWithEmptyWorkspace();
    tree.write('factory/agents/review/agent.md', '---\nrole: review\n---\nReview.\n');
    tree.write('LemmaScript-files.txt', 'apps/cli/src/workflow/kernel.machine.ts\n');

    const file = addWorkflow(tree, {
      name: 'release-gate',
      description: 'Verifies release readiness.',
      execution: 'parallel',
      maxRounds: 2,
      step: 'checks',
      agent: 'review',
    });

    expect(file).toBe('factory/workflows/release-gate.machine.ts');
    const source = tree.read(file, 'utf-8') ?? '';
    const parsed = parseWorkflowConfigSource(source, file);
    expect(parsed.name).toBe('release-gate');
    expect(parsed.steps.map((s) => s.id)).toEqual(['checks']);
    expect(source).toContain('//@ verify');
    expect(tree.read('LemmaScript-files.txt', 'utf-8')).toContain(file);

    // Duplicate workflow name fails loudly.
    expect(() => addWorkflow(tree, { name: 'release-gate' })).toThrow('already exists');
  });

  test('addWorkflowStep updates the single canonical machine and LemmaScript postconditions', () => {
    const tree = createTreeWithEmptyWorkspace();
    tree.write('factory/agents/review/agent.md', '---\nrole: review\n---\nReview.\n');
    tree.write('factory/agents/verify/agent.md', '---\nrole: verify\n---\nVerify.\n');

    addWorkflow(tree, {
      name: 'ship-check',
      step: 'council',
      agent: 'review',
    });
    const file = addWorkflowStep(tree, {
      workflow: 'ship-check',
      step: 'security-audit',
      dependsOn: 'council',
      required: true,
      agent: 'verify',
      skill: 'audit-codebase',
      prompt: 'Audit diff for security risks.',
    });

    const source = tree.read(file, 'utf-8') ?? '';
    const parsed = parseWorkflowConfigSource(source, file);
    expect(parsed.steps.map((s) => s.id)).toEqual(['council', 'security-audit']);
    expect(parsed.steps[1]?.dependsOn).toEqual(['council']);
    expect(source).toContain("export type ShipCheckStepId = 'council' | 'security-audit';");
    expect(source).toContain("\\result.council === 'pass' && \\result.securityAudit === 'pass'");

    // Duplicate step and unknown prerequisite fail loudly.
    expect(() => addWorkflowStep(tree, { workflow: 'ship-check', step: 'council' })).toThrow(
      'already declares step',
    );
    expect(() =>
      addWorkflowStep(tree, { workflow: 'ship-check', step: 'extra', dependsOn: 'missing' }),
    ).toThrow('does not exist');
  });

  test('generated and step-extended workflow verifies cleanly with LemmaScript and Dafny', () => {
    const tree = createTreeWithEmptyWorkspace();
    addWorkflow(tree, { name: 'smoke-gate', step: 'build', maxRounds: 2 });
    const rel = addWorkflowStep(tree, {
      workflow: 'smoke-gate',
      step: 'verify-smoke',
      dependsOn: 'build',
      required: true,
    });
    const source = tree.read(rel, 'utf-8') ?? '';

    const scratch = makeScratch();
    mkdirSync(path.join(scratch, 'factory/workflows'), { recursive: true });
    writeFileSync(
      path.join(scratch, 'lemmascript.json'),
      JSON.stringify({
        'string-semantics': 'javascript-utf16',
        'dafny-library': 'local',
        'run-log': false,
      }),
    );
    const machineFile = path.join(scratch, rel);
    writeFileSync(machineFile, source);

    const hasDafny =
      Bun.spawnSync(['dafny', '--version'], { stdout: 'ignore', stderr: 'ignore' }).exitCode === 0;
    const prefix = hasDafny
      ? []
      : [
          'mise',
          'exec',
          'dotnet@8.0.415',
          'dotnet:Dafny@4.11.0',
          'github:Z3Prover/z3@4.14.1',
          '--',
        ];
    const lscBin = path.resolve(import.meta.dir, '../../../node_modules/.bin/lsc');
    const gen = Bun.spawnSync([...prefix, lscBin, 'gen', '--backend=dafny', machineFile], {
      cwd: scratch,
      stdout: 'pipe',
      stderr: 'pipe',
    });
    expect(gen.exitCode).toBe(0);

    const check = Bun.spawnSync([...prefix, lscBin, 'check', '--backend=dafny', machineFile], {
      cwd: scratch,
      stdout: 'pipe',
      stderr: 'pipe',
    });
    expect(check.exitCode).toBe(0);
    expect(`${check.stdout.toString()}${check.stderr.toString()}`).toContain('0 errors');
  });
});
