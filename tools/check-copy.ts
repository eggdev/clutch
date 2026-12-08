import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { formatFinding } from '@tools/findings';
import type { Finding } from '@tools/findings';
import ts from 'typescript';
import { parse } from 'yaml';

/**
 * Product copy says what happened and what to do, with no filler. This reads
 * each string literal, template literal and JSX text in the product UI source
 * that `tools/copy-rules.yaml` names, and rejects each rule's phrase in it. A
 * project adds its own phrases and internal words in `.clutch/copy-rules.yaml`.
 * Comments are not copy, so they are never read. See
 * docs/contributing/setup/checks.md.
 */
const check = 'check-copy';
export const managedRules = 'tools/copy-rules.yaml';
export const projectRules = '.clutch/copy-rules.yaml';

/** One rule: a phrase, why it fails a person, and what to write instead. */
export type CopyRule = {
  readonly phrase: string;
  readonly reason: string;
  readonly use_instead: string;
  /** Only a string that says the phrase and nothing more fails, such as a bare "Something went wrong.". */
  readonly whole?: boolean;
};

type CopyRules = {
  readonly paths: ReadonlyArray<string>;
  readonly skip: ReadonlyArray<string>;
  readonly rules: ReadonlyArray<CopyRule>;
};

const said = (text: string) => text.trim().replaceAll(/\s+/gu, ' ').toLowerCase();
const escape = (text: string) => text.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);

/** Throws with the file and the fix when a rules file has a bad field. */
function readRules(file: string, text: string): CopyRules {
  const data: Record<string, unknown> | null = parse(text);
  const fail = (problem: string): never => {
    throw new Error(`${file}: ${problem}`);
  };
  const list = (key: string): Array<unknown> => {
    const value = data?.[key] ?? [];
    return Array.isArray(value) ? value : fail(`\`${key}\` is a list.`);
  };
  const words = (value: unknown, where: string) =>
    typeof value === 'string' && value.trim() ? value : fail(`${where} as text.`);
  const field = (item: unknown, key: string, index: number) =>
    words(
      typeof item === 'object' && item ? Reflect.get(item, key) : '',
      `rule ${index + 1} needs \`${key}\``,
    );
  return {
    paths: list('paths').map((item) => words(item, 'each `paths` entry is a glob')),
    skip: list('skip').map((item) => words(item, 'each `skip` entry is a glob')),
    rules: list('rules').map((item, index) => ({
      phrase: field(item, 'phrase', index),
      reason: field(item, 'reason', index),
      use_instead: field(item, 'use_instead', index),
      ...(typeof item === 'object' && item && Reflect.get(item, 'whole') === true
        ? { whole: true }
        : {}),
    })),
  };
}

/** The managed rules with the project's rules added, or the problem with a rules file. */
export async function loadRules(root: string): Promise<CopyRules> {
  const all: { paths: Array<string>; skip: Array<string>; rules: Array<CopyRule> } = {
    paths: [],
    skip: [],
    rules: [],
  };
  for (const file of [managedRules, projectRules]) {
    const text = await readFile(path.join(root, file), 'utf-8').catch(() => null);
    if (text !== null) {
      const more = readRules(file, text);
      all.paths.push(...more.paths);
      all.skip.push(...more.skip);
      all.rules.push(...more.rules);
    }
  }
  return all;
}

/** Each piece of text that can reach a person, with its line. A substitution reads as `{}`. */
export function copyStrings(file: string, content: string) {
  const source = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true);
  const found: Array<{ text: string; line: number }> = [];
  const add = (node: ts.Node, text: string) =>
    found.push({ text, line: source.getLineAndCharacterOfPosition(node.getStart()).line + 1 });
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      return;
    }
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      add(node, node.text);
    } else if (ts.isTemplateExpression(node)) {
      add(
        node,
        [node.head.text, ...node.templateSpans.map((span) => `{}${span.literal.text}`)].join(''),
      );
    } else if (ts.isJsxText(node) && node.text.trim()) {
      add(node, node.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

/** The findings of one file's copy against `rules`. */
export function findCopy(
  file: string,
  content: string,
  rules: ReadonlyArray<CopyRule>,
): Array<Finding> {
  const matchers = rules.map((rule) => ({
    rule,
    pattern: new RegExp(String.raw`(?<![\w'])${escape(said(rule.phrase))}(?![\w'])`, 'u'),
  }));
  return copyStrings(file, content).flatMap(({ text, line }) => {
    const copy = said(text);
    return matchers
      .filter(({ rule, pattern }) =>
        rule.whole ? copy.replace(/[.!…]+$/u, '') === said(rule.phrase) : pattern.test(copy),
      )
      .map(({ rule }) => ({
        id: `${check}/${rule.whole ? 'bare-phrase' : 'phrase'}`,
        file,
        line,
        problem: `says "${rule.phrase}". ${rule.reason}`,
        fix: `Use instead: ${rule.use_instead}`,
      }));
  });
}

/** The findings of the product UI source in `root`, by file and line. */
export async function checkCopy(root: string): Promise<Array<Finding>> {
  const rules = await loadRules(root);
  const skips = rules.skip.map((glob) => new Bun.Glob(glob));
  const files = new Set<string>();
  for (const glob of rules.paths) {
    for await (const file of new Bun.Glob(glob).scan({ cwd: root })) {
      if (!file.includes('node_modules/') && !skips.some((skip) => skip.match(file))) {
        files.add(file);
      }
    }
  }
  const findings: Array<Finding> = [];
  for (const file of files) {
    findings.push(...findCopy(file, await readFile(path.join(root, file), 'utf-8'), rules.rules));
  }
  return findings.toSorted((a, b) => a.file.localeCompare(b.file) || (a.line ?? 0) - (b.line ?? 0));
}

if (import.meta.main) {
  // It writes no findings file while it is observed: `validate --json` runs only blocking targets.
  const findings = await checkCopy(process.cwd());
  if (findings.length > 0) {
    console.error(
      [
        `Copy check failed (${findings.length}).`,
        `Product copy says what happened and what to do. Rules: ${managedRules} and ${projectRules}. See docs/contributing/setup/checks.md.`,
        '',
        ...findings.map(formatFinding),
      ].join('\n'),
    );
    process.exitCode = 1;
  } else {
    console.log('Copy check passed.');
  }
}
