import { appendFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

/**
 * Proves the path from a template copy to a product's first feature, end to
 * end, with no hand edit: in a scratch directory outside the repository, it
 * copies `git archive HEAD` as one root commit, pushes it to a local bare
 * origin named `example/shop`, runs the kickoff strip, removes the notes
 * example, generates a `catalog` feature, closes kickoff, and runs `bun
 * install`, `validate` and `journey --all`. It exits non-zero on the first
 * failed step and names it, with the end of its output. It deletes the
 * scratch directory afterwards, unless `--keep`.
 *
 * It runs unattended, so a scheduled task can run it each week. Each step's
 * full output goes to `proof.log` in the scratch directory.
 */

type Step = { name: string; run: () => Promise<void> };

const repoRoot = path.resolve(import.meta.dir, '..');

/** The environment of each step: colors on, as validate expects, and no inherited check base. */
function stepEnv() {
  const env = { ...process.env };
  delete env['NO_COLOR'];
  delete env['CHECK_BASE'];
  return env;
}

/** Runs `command` in `cwd`, appends its output to `log`, and throws with its tail when it fails. */
async function sh(log: string, cwd: string, command: Array<string>, input?: Uint8Array) {
  await appendFile(log, `\n$ ${command.join(' ')}\n`);
  const child = Bun.spawn(command, {
    cwd,
    env: stepEnv(),
    stdin: input ?? 'ignore',
    stdout: 'pipe',
    stderr: 'pipe',
  });
  const [out, err, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  await appendFile(log, `${out}${err}`);
  if (code !== 0) {
    const tail = `${out}${err}`.trimEnd().split('\n').slice(-30).join('\n');
    throw new Error(`\`${command.join(' ')}\` exited ${code}:\n${tail}`);
  }
  return out;
}

/** The steps of the proof in `scratch`. */
function steps(scratch: string, log: string): Array<Step> {
  const shop = path.join(scratch, 'shop');
  const origin = path.join(scratch, 'example', 'shop.git');
  const bun = process.execPath;
  const git = (...args: Array<string>) =>
    sh(log, shop, [
      'git',
      '-c',
      'user.name=Kickoff Proof',
      '-c',
      'user.email=kickoff-proof@example.com',
      '-c',
      'commit.gpgsign=false',
      '-c',
      'core.hooksPath=/dev/null',
      ...args,
    ]);
  const run = (...command: Array<string>) => sh(log, shop, command);
  const exec = async (...command: Array<string>) => {
    await sh(log, shop, command);
  };
  const commitAll = async (message: string) => {
    await git('add', '--all');
    await git('commit', '--quiet', '--no-verify', '--message', message);
  };
  return [
    {
      name: 'copy HEAD as one root commit',
      run: async () => {
        await mkdir(shop, { recursive: true });
        const archive = Bun.spawnSync(['git', '-C', repoRoot, 'archive', '--format=tar', 'HEAD']);
        if (archive.exitCode !== 0) {
          throw new Error(`git archive failed: ${archive.stderr.toString()}`);
        }
        await sh(log, shop, ['tar', '-x', '-f', '-'], archive.stdout);
        await git('init', '--quiet', '--initial-branch=main');
        await commitAll('Initial commit');
      },
    },
    {
      name: 'push to the fake origin example/shop',
      run: async () => {
        await mkdir(path.dirname(origin), { recursive: true });
        await sh(log, scratch, [
          'git',
          'init',
          '--quiet',
          '--bare',
          '--initial-branch=main',
          origin,
        ]);
        await git('remote', 'add', 'origin', origin);
        await git('push', '--quiet', '--no-verify', '--set-upstream', 'origin', 'main');
        await git('remote', 'set-head', 'origin', 'main');
        await git('switch', '--quiet', '--create', 'kickoff');
      },
    },
    { name: 'bun install', run: () => exec(bun, 'install') },
    {
      name: 'kickoff strip',
      run: async () => {
        await run(bun, 'tools/kickoff-strip.ts');
        await run(bun, 'install');
        await commitAll('chore: strip Clutch records');
      },
    },
    {
      name: 'remove the notes example',
      run: () => exec(bun, 'tools/kickoff-remove-example.ts'),
    },
    {
      name: 'generate the catalog feature',
      run: async () => {
        await run(bun, 'x', 'nx', 'g', '@tools/generators:feature', 'catalog', '--no-interactive');
        await run(bun, 'x', 'nx', 'sync');
        await run(bun, 'tools/check-contract.ts', '--write');
      },
    },
    {
      name: 'close kickoff',
      run: async () => {
        const filed = await run(
          bun,
          'tools/clutch.ts',
          'issues',
          'new',
          '--phase',
          'P1',
          '--title',
          'Kickoff follow-ups',
        );
        const id = /\b(CL-\d{3,})\b/u.exec(filed)?.[1];
        if (!id) {
          throw new Error(`clutch issues new named no issue id:\n${filed}`);
        }
        await run(bun, 'tools/check-kickoff-slots.ts', '--defer', id);
        await rm(path.join(shop, 'KICKOFF.md'));
        const agents = path.join(shop, 'AGENTS.md');
        const text = await readFile(agents, 'utf-8');
        await writeFile(
          agents,
          text
            .split('\n')
            .filter((line) => !line.includes('KICKOFF.md'))
            .join('\n'),
        );
        await appendFile(
          path.join(shop, 'clutch.yaml'),
          'deploy:\n  command: [echo, deployed]\n  url: https://shop.example\n',
        );
        await run(bun, 'x', 'oxfmt', '--no-error-on-unmatched-pattern', 'clutch.yaml', 'AGENTS.md');
        await commitAll('feat(catalog): open the catalog');
      },
    },
    { name: 'bun install after kickoff', run: () => exec(bun, 'install') },
    { name: 'validate', run: () => exec(bun, 'run', 'validate') },
    { name: 'journey --all', run: () => exec(bun, 'run', 'journey', '--all') },
  ];
}

/** Runs the proof. Returns the exit code. */
export async function proof(options: { keep: boolean; log: (line: string) => void }) {
  const scratch = await mkdtemp(path.join(tmpdir(), 'kickoff-proof-'));
  const log = path.join(scratch, 'proof.log');
  const started = Date.now();
  let failed: string | null = null;
  try {
    for (const step of steps(scratch, log)) {
      const at = Date.now();
      try {
        await step.run();
      } catch (error) {
        failed = step.name;
        options.log(`FAIL ${step.name}`);
        options.log(error instanceof Error ? error.message : String(error));
        break;
      }
      options.log(`ok   ${step.name} (${Math.round((Date.now() - at) / 1000)}s)`);
    }
  } finally {
    if (options.keep) {
      options.log(`Kept the scratch directory: ${scratch}`);
    } else {
      await rm(scratch, { recursive: true, force: true });
    }
  }
  const seconds = Math.round((Date.now() - started) / 1000);
  options.log(
    failed
      ? `Kickoff proof failed at "${failed}" after ${seconds}s.`
      : `Kickoff proof passed in ${seconds}s.`,
  );
  return failed ? 1 : 0;
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { keep: { type: 'boolean', default: false } } });
  process.exitCode = await proof({ keep: values.keep, log: console.log });
}
