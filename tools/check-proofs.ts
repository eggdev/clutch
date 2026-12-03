import { existsSync, readFileSync, writeFileSync } from 'node:fs';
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

/** The folders where a workflow machine may live. A project with none of them has no proofs to run. */
const machineFolders = ['factory/workflows', 'packages'];

/** The proof entries of the manifest at `root`: none when it is missing, or has only comments and blank lines. */
function proofEntries(root: string) {
  const manifestPath = path.join(root, manifestFile);
  return existsSync(manifestPath) ? parseProofManifest(readFileSync(manifestPath, 'utf-8')) : [];
}

/** Each `*.machine.ts` file under `machineFolders`, sorted, outside node_modules. */
function machineFiles(root: string) {
  const found: Array<string> = [];
  for (const folder of machineFolders.filter((item) => existsSync(path.join(root, item)))) {
    for (const file of new Bun.Glob(`**/*${machineSuffix}`).scanSync({
      cwd: path.join(root, folder),
    })) {
      if (!file.split('/').includes('node_modules')) {
        found.push(`${folder}/${file}`);
      }
    }
  }
  return found.toSorted();
}

/**
 * Validates manifest entries and sibling `.dfy` / `.dfy.gen` artifacts without
 * invoking Dafny. A manifest that is missing or lists nothing is a problem
 * only when a workflow machine exists under `machineFolders`: a project that
 * declined the factory has no proofs, and `skipsProofs` says so.
 */
export function checkProofManifest(root: string): Array<string> {
  const files = proofEntries(root);
  if (files.length === 0) {
    const machines = machineFiles(root);
    return machines.length === 0
      ? []
      : [
          `${manifestFile}: lists no proof, but ${machines.join(', ')} ${machines.length === 1 ? 'exists' : 'exist'}. Add each verified \`*.machine.ts\` workflow kernel to ${manifestFile}, one path per line.`,
        ];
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
  for (const machine of machineFiles(root)) {
    if (!seen.has(machine)) {
      problems.push(
        `${manifestFile}: missing ${machine}. Add each verified \`*.machine.ts\` workflow kernel to ${manifestFile}, one path per line.`,
      );
    }
  }
  return problems;
}

/** Whether there is nothing to prove: the manifest lists no proof, and no workflow machine exists. */
export const skipsProofs = (root: string) =>
  proofEntries(root).length === 0 && machineFiles(root).length === 0;

/**
 * Drops each manifest entry under a path that `removed` names: a file, or a
 * folder that ends with `/`. Comments and blank lines stay. Returns whether
 * it changed the manifest. kickoff-strip runs it after it removes paths.
 */
export function pruneProofManifest(root: string, removed: ReadonlyArray<string>) {
  const manifestPath = path.join(root, manifestFile);
  if (!existsSync(manifestPath)) {
    return false;
  }
  const text = readFileSync(manifestPath, 'utf-8');
  const gone = (entry: string) =>
    removed.some((item) => (item.endsWith('/') ? entry.startsWith(item) : entry === item));
  const kept = text.split('\n').filter((line) => {
    const [entry] = parseProofManifest(line);
    return entry === undefined || !gone(entry);
  });
  const next = kept.join('\n');
  if (next === text) {
    return false;
  }
  writeFileSync(manifestPath, next);
  return true;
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
  if (skipsProofs(root)) {
    console.log('No LemmaScript machine files configured; skipping proofs.');
    process.exit(0);
  }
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
