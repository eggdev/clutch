import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Verifies the LemmaScript proof manifest (`LemmaScript-files.txt`) and runs
 * Dafny verification strictly on `*.machine.ts` workflow kernels.
 * See docs/contributing/decisions/0011-verified-workflows-with-lemmascript.md.
 */

export const manifestFile = 'LemmaScript-files.txt';
export const machineSuffix = '.machine.ts';

/** Parses non-empty, non-comment file paths from `LemmaScript-files.txt`. */
export function parseProofManifest(text: string): Array<string> {
  const files: Array<string> = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const [filePath] = line.split(/\s+/u);
    if (filePath) {
      files.push(filePath.replaceAll('\\', '/'));
    }
  }
  return files;
}

/** Validates manifest entries and sibling `.dfy` / `.dfy.gen` artifacts without invoking Dafny. */
export function checkProofManifest(root: string): Array<string> {
  const manifestPath = path.join(root, manifestFile);
  if (!existsSync(manifestPath)) {
    return [
      `${manifestFile}: missing. Add each verified \`*.machine.ts\` workflow kernel to ${manifestFile}.`,
    ];
  }
  const files = parseProofManifest(readFileSync(manifestPath, 'utf-8'));
  if (files.length === 0) {
    return [`${manifestFile}: empty. List at least one verified \`*.machine.ts\` workflow kernel.`];
  }
  const problems: Array<string> = [];
  const seen = new Set<string>();
  for (const file of files) {
    if (seen.has(file)) {
      problems.push(`${manifestFile}: ${file} is listed more than once.`);
      continue;
    }
    seen.add(file);
    if (!file.endsWith(machineSuffix)) {
      problems.push(
        `${manifestFile}: ${file} does not end with ${machineSuffix}. Per decision 0011, LemmaScript verifies only pure workflow machine kernels.`,
      );
      continue;
    }
    const full = path.join(root, file);
    if (!existsSync(full)) {
      problems.push(`${manifestFile}: ${file} does not exist.`);
      continue;
    }
    const stem = file.slice(0, -'.ts'.length);
    for (const suffix of ['.dfy', '.dfy.gen']) {
      if (!existsSync(path.join(root, `${stem}${suffix}`))) {
        problems.push(
          `${file}: missing ${stem}${suffix}. Run \`bun x lsc gen --backend=dafny ${file}\`.`,
        );
      }
    }
  }
  return problems;
}

function commandExists(command: Array<string>) {
  const run = Bun.spawnSync(command, { stdout: 'ignore', stderr: 'ignore' });
  return run.exitCode === 0;
}

/** Resolves how to invoke `lsc check --backend=dafny --slow` with a working Dafny binary. */
function lscCheckCommand(root: string): Array<string> {
  const lsc = [process.execPath, 'x', 'lsc', 'check', '--backend=dafny', '--slow'];
  if (commandExists(['dafny', '--version'])) {
    return lsc;
  }
  const miseCommand = [
    'mise',
    'exec',
    'dotnet@8.0.415',
    'dotnet:Dafny@4.11.0',
    'github:Z3Prover/z3@4.14.1',
    '--',
  ];
  if (commandExists([...miseCommand, 'dafny', '--version'])) {
    return [...miseCommand, ...lsc];
  }
  throw new Error(
    `dafny is not available in ${root}. Install Dafny 4.11.0 and Z3 (or enable mise dotnet@8.0.415, dotnet:Dafny@4.11.0 and github:Z3Prover/z3@4.14.1).`,
  );
}

if (import.meta.main) {
  const root = process.cwd();
  const manifestOnly = process.argv.includes('--manifest-only');
  const problems = checkProofManifest(root);
  if (problems.length > 0) {
    console.error(
      [
        `Proof manifest check failed (${problems.length}).`,
        'See docs/contributing/decisions/0011-verified-workflows-with-lemmascript.md.',
        '',
        ...problems,
      ].join('\n'),
    );
    process.exit(1);
  }
  if (manifestOnly) {
    console.log('LemmaScript proof manifest is valid.');
    process.exit(0);
  }
  const cmd = lscCheckCommand(root);
  const run = Bun.spawnSync(cmd, { cwd: root, stdout: 'inherit', stderr: 'inherit' });
  if (run.exitCode !== 0) {
    process.exit(run.exitCode ?? 1);
  }
}
