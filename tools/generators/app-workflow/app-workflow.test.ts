import { afterEach, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { checkProofManifest } from '@tools/check-proofs';
import { checkStructure } from '@tools/check-structure';
import { addAppWorkflow } from '@tools/generators/app-workflow/generator.ts';
import { addPackage } from '@tools/generators/package/generator.ts';
import {
  inFolder,
  lintFolder,
  root,
  typeErrorsOf,
  workspace,
} from '@tools/generators/testing/workspace.ts';

const miseDafny = [
  'mise',
  'exec',
  'dotnet@8.0.415',
  'dotnet:Dafny@4.11.0',
  'github:Z3Prover/z3@4.14.1',
  '--',
];

function hasDafny(prefix: Array<string>) {
  const executable = prefix[0] ?? 'dafny';
  return (
    Bun.which(executable) !== null &&
    Bun.spawnSync([...prefix, 'dafny', '--version'], { stdout: 'ignore', stderr: 'ignore' })
      .exitCode === 0
  );
}

function findDafny() {
  if (hasDafny([])) {
    return [];
  }
  return hasDafny(miseDafny) ? miseDafny : undefined;
}

const dafnyPrefix = findDafny();
const scratchDirs: Array<string> = [];

function makeScratch() {
  const dir = mkdtempSync(path.join(tmpdir(), 'clutch-app-wf-'));
  scratchDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of scratchDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('app-workflow generator', () => {
  test('scaffolds a compiling, lint-clean package workflow, Effect handlers and UI query', async () => {
    const tree = await workspace();
    addPackage(tree, { name: 'billing', sections: 'contract,runtime' });

    const machinePath = addAppWorkflow(tree, { package: 'billing', name: 'approval' });
    expect(machinePath).toBe('packages/billing/workflows/approval.machine.ts');
    expect(tree.exists('packages/billing/workflows/approval.server.ts')).toBe(true);
    expect(tree.exists('packages/billing/ui/approval-workflow.ts')).toBe(true);
    expect(tree.read('LemmaScript-files.txt', 'utf-8')).toContain(
      'packages/billing/workflows/approval.machine.ts\n',
    );

    const contract = tree.read('packages/billing/contract/billing.ts', 'utf-8') ?? '';
    expect(contract).toContain("workflow('billing/approval', approvalMachine)");
    expect(contract).toContain("workflowStateRecord('ApprovalWorkflowState', approvalWorkflow");
    expect(contract).toContain('workflowEffectJob(approvalWorkflow)');
    expect(contract).toContain('workflows: [approvalWorkflow]');

    const server = tree.read('packages/billing/runtime/server.server.ts', 'utf-8') ?? '';
    expect(server).toContain('approvalWorkflowEffects');

    // Duplicate workflow name fails loudly.
    expect(() => addAppWorkflow(tree, { package: 'billing', name: 'approval' })).toThrow(
      'already exists',
    );
    // Missing package fails loudly.
    expect(() => addAppWorkflow(tree, { package: 'missing', name: 'approval' })).toThrow(
      'does not exist',
    );

    expect(await typeErrorsOf(tree, 'billing')).toEqual([]);
    const check = await inFolder(tree, (folder) => ({
      lint: lintFolder(folder),
      structure: checkStructure(folder),
    }));
    expect(check.lint).toEqual([]);
    expect(check.structure).toEqual([]);
  }, 30_000);

  test('works with an existing contract that has no workflows property yet', async () => {
    const tree = await workspace();
    addPackage(tree, { name: 'orders', sections: 'contract,runtime' });
    const contractFile = 'packages/orders/contract/orders.ts';
    const legacy = (tree.read(contractFile, 'utf-8') ?? '').replace('  workflows: [],\n', '');
    tree.write(contractFile, legacy);

    addAppWorkflow(tree, { package: 'orders', name: 'fulfillment' });
    const updated = tree.read(contractFile, 'utf-8') ?? '';
    expect(updated).toContain('workflows: [fulfillmentWorkflow]');
    expect(await typeErrorsOf(tree, 'orders')).toEqual([]);
  }, 30_000);

  test('generated application workflow kernel generates and verifies cleanly with LemmaScript and Dafny', async () => {
    const tree = await workspace();
    addPackage(tree, { name: 'billing', sections: 'contract,runtime' });
    const rel = addAppWorkflow(tree, { package: 'billing', name: 'approval' });
    const source = tree.read(rel, 'utf-8') ?? '';

    const scratch = makeScratch();
    const machineFile = path.join(scratch, rel);
    mkdirSync(path.dirname(machineFile), { recursive: true });
    writeFileSync(
      path.join(scratch, 'lemmascript.json'),
      JSON.stringify({
        'string-semantics': 'javascript-utf16',
        'dafny-library': 'local',
        'run-log': false,
      }),
    );
    writeFileSync(path.join(scratch, 'LemmaScript-files.txt'), `${rel}\n`);
    writeFileSync(machineFile, source);

    const lscBin = path.join(root, 'node_modules/.bin/lsc');
    const gen = Bun.spawnSync([...(dafnyPrefix ?? []), lscBin, 'gen', '--backend=dafny', rel], {
      cwd: scratch,
      stdout: 'pipe',
      stderr: 'pipe',
    });
    expect(gen.exitCode).toBe(0);
    expect(existsSync(machineFile.replace(/\.ts$/u, '.dfy'))).toBe(true);
    expect(existsSync(machineFile.replace(/\.ts$/u, '.dfy.gen'))).toBe(true);
    expect(checkProofManifest(scratch)).toEqual([]);

    if (!dafnyPrefix) {
      return;
    }

    const verify = Bun.spawnSync([...dafnyPrefix, lscBin, 'check', '--backend=dafny', '--slow'], {
      cwd: scratch,
      stdout: 'pipe',
      stderr: 'pipe',
    });
    const output = `${verify.stdout.toString()}${verify.stderr.toString()}`;
    expect(output).toContain('0 errors');
    expect(verify.exitCode).toBe(0);
  }, 60_000);
});
