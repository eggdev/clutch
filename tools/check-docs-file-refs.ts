import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';

import { blankFences, listDocs, readDoc } from '@tools/docs-files';
import { Option } from 'effect';

/**
 * A relative Markdown link, or an inline code path that starts at a repository
 * root folder, must name a file that exists. Fenced examples are skipped. A
 * code path is checked only when its parent folder exists, so an example of a
 * folder that a doc proposes is not an error. A code path right after "no",
 * "not" or "without" states an absence and is skipped. The design docs also
 * name only components the design system exports: see below.
 */
const roots = ['apps/', 'features/', 'packages/', 'docs/', 'tools/', '.agents/', '.github/'];
const ignored = /(?:^|\/)\.env(?:\.(?!example$)[^/]+)?$|NNNN|\.\.\./u;

export type Reference = {
  file: string;
  line: number;
  path: string;
  kind: 'code' | 'link' | 'directory';
};

function inCheckout(relative: string): boolean {
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function directoryProblem(root: string, destination: string): string | null {
  let target = root;
  for (const segment of destination.split(path.sep)) {
    try {
      target = realpathSync(path.join(target, segment));
    } catch {
      return 'does not exist.';
    }
    if (!inCheckout(path.relative(root, target))) {
      return null;
    }
  }
  return statSync(target).isDirectory() ? null : 'is not a directory.';
}

export function collectReferences(file: string, content: string): Array<Reference> {
  const references: Array<Reference> = [];
  const resolve = (token: string, kind: Reference['kind']) => {
    const value = token.replace(/[?#].*$/u, '').replace(/:\d+(?::\d+)?$/u, '');
    if (
      /^[a-z][a-z0-9+.-]*:/iu.test(value) ||
      value.startsWith('/') ||
      !(kind === 'directory' ? value.endsWith('/') : /\.[A-Za-z0-9]{1,10}$/u.test(value))
    ) {
      return null;
    }
    const fromPage = kind !== 'code' || value.startsWith('./') || value.startsWith('../');
    if (!fromPage && !roots.some((root) => value.startsWith(root))) {
      return null;
    }
    const target = path
      .normalize(fromPage ? path.join(path.dirname(file), value) : value)
      .replace(/\/$/u, '');
    return inCheckout(target) ? target : null;
  };
  for (const [index, line] of blankFences(content).split('\n').entries()) {
    for (const match of line.matchAll(/`([^`\s]+)`/gu)) {
      if (
        /\b(?:no|not|without|missing)\s+$/iu.test(line.slice(0, match.index)) ||
        !Option.getOrThrow(Option.fromUndefinedOr(match[1])).includes('/')
      ) {
        continue;
      }
      if (/[*?<>$|()[\]{}!]/u.test(Option.getOrThrow(Option.fromUndefinedOr(match[1])))) {
        continue;
      }
      const target = resolve(Option.getOrThrow(Option.fromUndefinedOr(match[1])), 'code');
      if (target) {
        references.push({ file, line: index + 1, path: target, kind: 'code' });
      }
    }
    for (const match of line
      .replaceAll(/`[^`]*`/gu, (span) => ' '.repeat(span.length))
      .matchAll(/!?\[[^\]]*\]\(([^)\s]+)\)/gu)) {
      const token = Option.getOrThrow(Option.fromUndefinedOr(match[1]));
      const kind =
        !match[0].startsWith('!') && token.replace(/[?#].*$/u, '').endsWith('/')
          ? 'directory'
          : 'link';
      const target = resolve(token, kind);
      if (target) {
        references.push({ file, line: index + 1, path: target, kind });
      }
    }
  }
  return references;
}

/**
 * The design docs name only what the design system has, and the inventory
 * covers the whole system folder.
 *
 * - DESIGN.md and each page under docs/design/ name a component four ways:
 *   as a call (`Stack(h, …)`) or an element (`<Stack />`) in inline code, as
 *   the backticked name that starts a table cell, such as a chooser row, or in
 *   a list of backticked names that holds a real component. Each such name is
 *   an export of packages/design-system. A name followed by `(planned` is
 *   skipped.
 * - docs/design/inventory.md lists every module of packages/design-system/ui/web/
 *   in its text blocks, and no other name. It counts the `block-*` modules
 *   instead of listing them, and the count matches the folder.
 */
const system = 'packages/design-system';
const web = `${system}/ui/web`;
const native = `${system}/ui/native`;
const inventory = 'docs/design/inventory.md';

/** DESIGN.md and every page under docs/design/, sorted. */
function designDocs(root: string): Array<string> {
  const walk = (dir: string): Array<string> =>
    existsSync(path.join(root, dir))
      ? readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
          const file = `${dir}/${entry.name}`;
          if (entry.isDirectory()) {
            return walk(file);
          }
          return entry.name.endsWith('.md') ? [file] : [];
        })
      : [];
  return [
    ...(existsSync(path.join(root, 'DESIGN.md')) ? ['DESIGN.md'] : []),
    ...walk('docs/design').toSorted(),
  ];
}

const exported =
  /^export\s+(?:declare\s+)?(?:async\s+)?(?:function\*?|const|let|class|type|interface|enum)\s+(\w+)/gmu;

/** The names that each source file under `dir` exports, components and types alike. */
function exportsUnder(root: string, dir: string, deep: boolean): Set<string> {
  const names = new Set<string>();
  if (!existsSync(path.join(root, dir))) {
    return names;
  }
  for (const entry of readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const file = `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      if (deep && entry.name !== 'node_modules') {
        for (const name of exportsUnder(root, file, deep)) {
          names.add(name);
        }
      }
    } else if (/\.[cm]?[jt]sx?$/u.test(entry.name)) {
      for (const [, name = ''] of readFileSync(path.join(root, file), 'utf-8').matchAll(exported)) {
        names.add(name);
      }
    }
  }
  return names;
}

const identifier = /^[A-Z][A-Za-z0-9]*[a-z][A-Za-z0-9]*$/u;
const separator = /^\s*(?:,|\/|,?\s*(?:and|or|then))?\s*(?:then\s*)?$/u;

/**
 * The backticked names of each list in one table cell or line, such as
 * "`Sheet`, `Drawer`, and `Dialog`", when the list names a real component.
 */
function listNames(cell: string, components: ReadonlySet<string>): Array<string> {
  const lists: Array<Array<string>> = [];
  let list: Array<string> = [];
  let end = -1;
  for (const match of cell.matchAll(/`([^`]+)`(\s*_?\(planned)?/gu)) {
    if (end !== -1 && !separator.test(cell.slice(end, match.index))) {
      lists.push(list);
      list = [];
    }
    if (!match[2] && identifier.test(match[1] ?? '')) {
      list.push(match[1] ?? '');
    }
    end = match.index + match[0].length;
  }
  lists.push(list);
  return lists
    .filter((names) => names.length > 1 && names.some((name) => components.has(name)))
    .flat();
}

/** The components that one line of a design doc names, by call, element, table cell or list. */
export function namedComponents(line: string, components: ReadonlySet<string>): Array<string> {
  const inCode = [...line.matchAll(/`([^`]+)`(\s*_?\(planned)?/gu)].flatMap(
    ([, code = '', planned]) =>
      planned
        ? []
        : [
            ...code.matchAll(
              /(?:^|[^\w.])<?([A-Z][A-Za-z0-9]*[a-z][A-Za-z0-9]*)(?=\(h\b|\s[^>]*\/>|\s+\w+=)/gu,
            ),
          ].map(([, name = '']) => name),
  );
  const cells = line.startsWith('|') ? line.split('|') : [];
  const inCells = cells.flatMap((cell) => {
    const [, name = '', planned] = /^\s*`([^`]+)`(\s*_?\(planned)?/u.exec(cell) ?? [];
    return identifier.test(name) && !planned ? [name] : [];
  });
  const inLists = line.split('|').flatMap((cell) => listNames(cell, components));
  return [...new Set([...inCode, ...inCells, ...inLists])];
}

/** Each component name in a design doc that the design system does not export. */
function unknownComponents(root: string): Array<string> {
  const components = new Set(
    [...exportsUnder(root, web, false), ...exportsUnder(root, native, false)].filter((name) =>
      identifier.test(name),
    ),
  );
  const known = exportsUnder(root, system, true);
  const errors: Array<string> = [];
  for (const file of designDocs(root)) {
    for (const [index, line] of readFileSync(path.join(root, file), 'utf-8')
      .split('\n')
      .entries()) {
      for (const name of namedComponents(line, components)) {
        if (!known.has(name)) {
          errors.push(
            `${file}:${index + 1}: \`${name}\` is not a component of the design system. Name one it exports, mark the name \`(planned)\`, or add the component.`,
          );
        }
      }
    }
  }
  return errors;
}

/** The inventory's gaps: a module it leaves out, a name with no module, a wrong block count. */
export function inventoryGaps(text: string, modules: ReadonlyArray<string>): Array<string> {
  const listed = new Map<string, number>();
  let inBlock = false;
  for (const [index, line] of text.split('\n').entries()) {
    if (line.startsWith('```')) {
      inBlock = !inBlock && line.trim() === '```text';
    } else if (inBlock) {
      for (const name of line.split(/\s+/u).filter(Boolean)) {
        listed.set(name, index + 1);
      }
    }
  }
  const blocks = modules.filter((name) => name.startsWith('block-'));
  const others = new Set(modules.filter((name) => !name.startsWith('block-')));
  const errors = [...others]
    .filter((name) => !listed.has(name))
    .map(
      (name) =>
        `${inventory}: \`${name}\` is a module of \`${web}/\` that the inventory leaves out. Add it to the group of its kind.`,
    );
  for (const [name, line] of listed) {
    if (!others.has(name)) {
      errors.push(
        `${inventory}:${line}: \`${name}\` names no module in \`${web}/\`. Fix the name, or remove it.`,
      );
    }
  }
  const count = /\bthe (\d+) `block-\*` modules/iu.exec(text);
  if (blocks.length > 0 && Number(count?.[1]) !== blocks.length) {
    errors.push(
      `${inventory}: the folder has ${blocks.length} \`block-*\` modules. Say "the ${blocks.length} \`block-*\` modules".`,
    );
  }
  return errors;
}

/** Every problem with the design docs' names, or none when the project has no design system. */
export function checkDesignDocs(root: string): Array<string> {
  if (!existsSync(path.join(root, web))) {
    return [];
  }
  const modules = readdirSync(path.join(root, web))
    .filter((file) => file.endsWith('.ts'))
    .map((file) => file.slice(0, -'.ts'.length));
  const gaps = existsSync(path.join(root, inventory))
    ? inventoryGaps(readFileSync(path.join(root, inventory), 'utf-8'), modules)
    : [];
  return [...unknownComponents(root), ...gaps];
}

export async function checkDocsFileRefs(root: string): Promise<Array<string>> {
  const errors: Array<string> = [];
  const checkout = realpathSync(root);
  const is = (target: string, kind: 'file' | 'directory') =>
    existsSync(path.join(root, target)) &&
    (kind === 'file'
      ? statSync(path.join(root, target)).isFile()
      : statSync(path.join(root, target)).isDirectory());
  for (const file of await listDocs(root)) {
    for (const reference of collectReferences(file, await readDoc(root, file))) {
      if (ignored.test(reference.path)) {
        continue;
      }
      if (reference.kind === 'directory') {
        const problem = directoryProblem(checkout, reference.path);
        if (problem) {
          errors.push(`${reference.file}:${reference.line}: \`${reference.path}\` ${problem}`);
        }
        continue;
      }
      if (is(reference.path, 'file')) {
        continue;
      }
      const parent = path.dirname(reference.path);
      if (reference.kind === 'code' && parent !== '.' && !is(parent, 'directory')) {
        continue;
      }
      errors.push(`${reference.file}:${reference.line}: \`${reference.path}\` does not exist.`);
    }
  }
  return [...errors, ...checkDesignDocs(root)];
}

if (import.meta.main) {
  const errors = await checkDocsFileRefs(process.cwd());
  if (errors.length) {
    console.error(
      [
        `Docs file reference check failed (${errors.length}).`,
        'Fix the path or name, or remove the invalid reference.',
        '',
        ...errors,
      ].join('\n'),
    );
    process.exitCode = 1;
  } else {
    console.log('Docs file, directory and component references resolve.');
  }
}
