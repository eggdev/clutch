import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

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
export const inventory = 'docs/design/inventory.md';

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
