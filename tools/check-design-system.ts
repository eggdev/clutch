import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import {
  compareBaseline,
  formatJson,
  lintFindings,
  readBaseline,
  ruleTotals,
  tally,
  writeBaseline,
} from '@tools/design-system/baseline';
import type { Counts, Located, Stale } from '@tools/design-system/baseline';
import { designDocs, docsFindings, metaFindings } from '@tools/design-system/checks';
import { inventoryFile, inventoryFindings } from '@tools/design-system/inventory';
import { checkParity } from '@tools/design-system/parity';
import { componentsSection, systemIndex, systemModules } from '@tools/design-system/system';
import type { SystemModule } from '@tools/design-system/system';
import { formatFinding } from '@tools/findings';
import type { Finding } from '@tools/findings';
import { baselineFile, indexFile } from '@tools/lint/component-policy.mjs';

/**
 * The design-system validator. It checks what needs the whole system: web and
 * native parity, a meta for every component, metas that read as data, and
 * design docs that name only real components. It writes
 * `.clutch/design-system.json`, the index that the design lint reads, and
 * keeps `.clutch/design-baseline.json` for the lint and itself. A local run
 * lowers the baseline; CI fails on a new finding, on a baseline entry above
 * what is still there and on a stale index. `--hook <file>...` checks only
 * what the edited files touch. `--write-baseline` records every finding, once,
 * when a project adopts the checks. See docs/contributing/setup/checks.md#design-system.
 */

export type Options = {
  /** Fail instead of writing: CI, or `--check`. */
  readonly ci: boolean;
  /** Record every current finding as the baseline. */
  readonly writeBaseline?: boolean;
  /** Check only these edited files, from the repository root. */
  readonly hook?: ReadonlyArray<string>;
};

export type Result = {
  readonly errors: Array<Finding>;
  readonly added: Array<Located>;
  readonly stale: Array<Stale>;
  readonly baseline: Counts;
  readonly wrote: Array<string>;
};

/** The design docs and the files of the system folders and packages, which a hook run checks. */
export function isDesignFile(root: string, file: string) {
  const { folders } = componentsSection(root);
  return (
    file.endsWith('.meta.ts') ||
    file === 'DESIGN.md' ||
    file.startsWith('docs/design/') ||
    folders.some(
      (folder) => file.startsWith(`${folder}/`) || file.startsWith(`${path.dirname(folder)}/`),
    )
  );
}

/**
 * The token problems of the web-only `*.stylex.ts` files of the design system
 * (or of `files`), which tools/design-tokens.ts reads with its StyleX shim.
 */
function stylexFindings(root: string, files: ReadonlyArray<string>): Array<Located> {
  if (!existsSync(path.join(root, 'tools/design-tokens.ts'))) {
    return [];
  }
  const run = Bun.spawnSync(['bun', 'tools/design-tokens.ts', '--stylex-problems', ...files], {
    cwd: root,
  });
  if (run.exitCode !== 0) {
    throw new Error(`tools/design-tokens.ts --stylex-problems failed: ${run.stderr.toString()}`);
  }
  return (JSON.parse(run.stdout.toString()) as Array<{ file: string; problem: string }>).map(
    ({ file, problem }) => ({
      file,
      rule: 'design-system/stylex-tokens',
      text: `${problem.split(': ')[0]} ${/`[^`]*`/u.exec(problem)?.[0] ?? problem}`,
      problem,
      fix: 'Read a token of tokens.stylex.ts, so the value follows theme.css. See docs/principles/design-tokens.md.',
    }),
  );
}

/** A finding of the validator itself, in the shape the shared findings use. */
const asFinding = ({ file, rule, line, problem, fix }: Located): Finding => ({
  id: rule,
  file,
  ...(line === undefined ? {} : { line }),
  problem,
  fix,
});

/** Writes the index that the lint reads, or in CI reports that it is stale. */
function syncIndex(root: string, modules: ReadonlyArray<SystemModule>, ci: boolean) {
  const index = formatJson(indexFile, systemIndex(root, modules));
  const indexPath = path.join(root, indexFile);
  if ((existsSync(indexPath) ? readFileSync(indexPath, 'utf-8') : '') === index) {
    return { errors: [], wrote: [] };
  }
  if (ci) {
    const error: Finding = {
      id: 'design-system/stale-index',
      file: indexFile,
      problem: 'The index of the design system does not match the code.',
      fix: 'Run `bun tools/check-design-system.ts` and commit the index.',
    };
    return { errors: [error], wrote: [] };
  }
  writeFileSync(indexPath, index);
  return { errors: [], wrote: [indexFile] };
}

/**
 * The validator's own findings: the errors that always fail, and the findings
 * that the baseline may hold. A hook run looks only at the edited files.
 */
function ownFindings(
  root: string,
  modules: ReadonlyArray<SystemModule>,
  hook: ReadonlyArray<string> | undefined,
) {
  const touched = (files: ReadonlyArray<string>) =>
    !hook || files.some((file) => hook.includes(file));
  const metas = metaFindings(root, modules);
  const metaFiles = new Set(
    modules
      .map((module) => [module.metaFile, ...module.files.map(({ file }) => file)])
      .filter(touched)
      .flat(),
  );
  const inScope = (finding: { file: string }) => !hook || metaFiles.has(finding.file);
  const stylexFiles = hook?.filter((file) => file.endsWith('.stylex.ts')) ?? [];
  const own: Array<Located> = [
    ...(hook
      ? []
      : checkParity(root).map((finding) => ({
          file: finding.file,
          rule: finding.id,
          text: finding.problem,
          line: finding.line,
          problem: finding.problem,
          fix: finding.fix,
        }))),
    ...metas.baselined.filter(inScope),
    ...docsFindings(
      root,
      modules,
      designDocs(root).filter((file) => touched([file])),
    ),
    ...(!hook || stylexFiles.length > 0 ? stylexFindings(root, stylexFiles) : []),
    ...(touched([inventoryFile]) ? inventoryFindings(root) : []),
  ];
  return { errors: metas.errors.filter(inScope), own, touched };
}

/** Runs the validator on `root`. */
export function validateDesignSystem(root: string, options: Options): Result {
  const modules = systemModules(root);
  const index = syncIndex(root, modules, options.ci);
  const wrote = [...index.wrote];
  const hook = options.hook?.filter((file) => isDesignFile(root, file));
  const { errors, own, touched } = ownFindings(root, modules, hook);
  const baseline = readBaseline(root);
  const lintFiles = options.writeBaseline
    ? ['apps', 'features', 'packages']
    : Object.keys(baseline).filter(
        (file) =>
          !hook &&
          Object.keys(baseline[file] ?? {}).some((rule) => !rule.startsWith('design-system/')),
      );
  const lint = lintFiles.length > 0 ? lintFindings(root, lintFiles) : [];
  if (options.writeBaseline) {
    const counts = tally([...own, ...lint]);
    writeBaseline(root, counts);
    return {
      errors: [...index.errors, ...errors],
      added: [],
      stale: [],
      baseline: counts,
      wrote: [...wrote, baselineFile],
    };
  }
  const linted = new Set(lintFiles);
  const checked = (file: string, rule: string) =>
    rule.startsWith('design-system/') ? touched([file]) : linted.has(file);
  const { added, stale, next } = compareBaseline(baseline, [...own, ...lint], checked);
  const ownAdded = added.filter(({ rule }) => rule.startsWith('design-system/'));
  const lower = stale.length > 0 && !options.ci && !hook;
  if (lower) {
    writeBaseline(root, next);
    wrote.push(baselineFile);
  }
  return {
    errors: [...index.errors, ...errors, ...ownAdded.map(asFinding)],
    added: ownAdded,
    stale: options.ci && !hook ? stale : [],
    baseline: lower ? next : baseline,
    wrote,
  };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const hookAt = args.indexOf('--hook');
  const hook =
    hookAt === -1 ? undefined : args.slice(hookAt + 1).filter((item) => !item.startsWith('--'));
  const root = process.cwd();
  if (hook && !hook.some((file) => isDesignFile(root, file))) {
    process.exit(0);
  }
  const result = validateDesignSystem(root, {
    ci: Boolean(process.env['CI']) || args.includes('--check'),
    writeBaseline: args.includes('--write-baseline'),
    ...(hook ? { hook } : {}),
  });
  const totals = ruleTotals(result.baseline);
  const entries = totals.reduce((sum, [, count]) => sum + count, 0);
  const problems = [
    ...result.errors.map(formatFinding),
    ...result.stale.map(
      ({ file, rule, text, from, to }) =>
        `${baselineFile}: ${file} ${rule} \`${text}\` counts ${from}, and ${to} remain. Run \`bun tools/check-design-system.ts\` and commit the smaller baseline.`,
    ),
  ];
  if (problems.length > 0) {
    console.error(
      [
        `The design-system check failed (${problems.length}).`,
        'Each line names the file, the problem and the fix. See docs/contributing/setup/checks.md#design-system.',
        '',
        ...problems,
      ].join('\n'),
    );
    process.exitCode = hook ? 2 : 1;
  } else if (!hook) {
    console.log(
      [
        ...result.wrote.map((file) => `Wrote ${file}.`),
        `The design system passes. The baseline holds ${entries} old findings${
          totals.length > 0
            ? `; most in ${totals
                .slice(0, 3)
                .map(([rule, count]) => `${rule} (${count})`)
                .join(', ')}`
            : ''
        }.`,
      ].join('\n'),
    );
  }
}
