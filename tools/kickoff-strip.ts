import { existsSync } from 'node:fs';
import { lstat, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { collectReferences } from '@tools/check-docs-file-refs';
import { listDocs, readDoc } from '@tools/docs-files';
import { parse, parseDocument } from 'yaml';

/**
 * The first step of kickoff in a project made with `gh repo create --template`.
 * That copy carries Clutch's own records. This script applies `strip:` in
 * clutch.files.yaml: it removes each `remove` path, empties each `empty` path
 * and drops each `config` key from clutch.yaml. A doc link to a file that it
 * removed then points at Clutch's copy on GitHub, so the doc still resolves.
 *
 * It refuses in Clutch itself, in a project that the installer set up, and
 * after kickoff. A second run changes nothing.
 */
type Strip = { remove: Array<string>; empty: Array<string>; config: Array<string> };

export type StripResult = {
  removed: Array<string>;
  emptied: Array<string>;
  relinked: Array<string>;
};

/** `owner/name` of a GitHub remote URL. */
export const slug = (url: string) =>
  url
    .trim()
    .replace(/\.git$/u, '')
    .replace(/^.*github\.com[:/]/u, '');

const templateRepo = async (root: string) =>
  (
    parse(await readFile(path.join(root, 'clutch.yaml'), 'utf-8')) as {
      template?: { repo?: string };
    }
  ).template?.repo;

/** Why the script must not run in `root`, or null when it may. `origin` is the remote URL. */
export async function refusal(root: string, origin: string | null) {
  if (!existsSync(path.join(root, 'KICKOFF.md'))) {
    return 'KICKOFF.md is gone, so kickoff is done.';
  }
  if (existsSync(path.join(root, '.template-install/manifest.json'))) {
    return 'The installer set up this project, and it copies no Clutch records.';
  }
  const template = await templateRepo(root);
  if (template && origin && slug(origin) === template) {
    return `This is ${template} itself. Run the strip in a project made from it.`;
  }
  return null;
}

/** lstat, so a symlink whose target is gone still counts. */
const exists = async (file: string) => Boolean(await lstat(file).catch(() => null));

/** Empties a file, or a folder but its README.md. Returns the paths it removed, and whether it changed. */
async function empty(root: string, item: string) {
  const full = path.join(root, item);
  if (!item.endsWith('/')) {
    const changed = (await exists(full)) && Bun.file(full).size > 0;
    if (changed) {
      await writeFile(full, '');
    }
    return { gone: [], changed };
  }
  await mkdir(full, { recursive: true });
  const names = await readdir(full);
  const gone = names.filter((name) => !['README.md', '.gitkeep'].includes(name));
  for (const name of gone) {
    await rm(path.join(full, name), { recursive: true, force: true });
  }
  const left = await readdir(full);
  if (left.length === 0) {
    await writeFile(path.join(full, '.gitkeep'), '');
  }
  return {
    gone: gone.map((name) => `${item}${name}`),
    changed: gone.length > 0 || left.length === 0,
  };
}

/** Drops each dotted path in `keys` from clutch.yaml, and keeps its comments. */
async function dropKeys(root: string, keys: Array<string>) {
  const file = path.join(root, 'clutch.yaml');
  const doc = parseDocument(await readFile(file, 'utf-8'));
  const present = keys.map((key) => key.split('.')).filter((key) => doc.hasIn(key));
  for (const key of present) {
    doc.deleteIn(key);
  }
  if (present.length === 0) {
    return [];
  }
  await writeFile(file, doc.toString());
  // The YAML writer spaces flow maps its own way. The project's formatter puts them back.
  const format = Bun.spawnSync([process.execPath, 'x', 'oxfmt', file], { cwd: import.meta.dir });
  if (format.exitCode !== 0) {
    throw new Error(`oxfmt could not format clutch.yaml: ${format.stderr}`);
  }
  return present.map((key) => `clutch.yaml ${key.join('.')}`);
}

/** Points each relative doc link to a path in `gone` at `repo` on GitHub. Returns the docs it changed. */
async function relink(root: string, gone: Array<string>, repo: string) {
  const changed: Array<string> = [];
  for (const file of await listDocs(root)) {
    const content = await readDoc(root, file);
    const lines = content.split('\n');
    const stale = collectReferences(file, content).filter(
      (reference) => reference.kind === 'link' && gone.includes(reference.path),
    );
    for (const { line, path: target } of stale) {
      lines[line - 1] = (lines[line - 1] ?? '').replaceAll(
        /\]\(([^)\s#]+)(#[^)\s]*)?\)/gu,
        (link: string, href: string, anchor = '') =>
          path.normalize(path.join(path.dirname(file), href)) === target
            ? `](https://github.com/${repo}/blob/main/${target}${anchor})`
            : link,
      );
    }
    const next = lines.join('\n');
    if (next !== content) {
      await writeFile(path.join(root, file), next);
      changed.push(file);
    }
  }
  return changed;
}

/** Applies `strip:` of clutch.files.yaml in `root`. */
export async function strip(root: string): Promise<StripResult> {
  const list = parse(await readFile(path.join(root, 'clutch.files.yaml'), 'utf-8')) as {
    strip: Strip;
  };
  const removed: Array<string> = [];
  for (const item of list.strip.remove) {
    if (await exists(path.join(root, item))) {
      await rm(path.join(root, item), { recursive: true, force: true });
      removed.push(item);
    }
  }
  const emptied: Array<string> = [];
  for (const item of list.strip.empty) {
    const { gone, changed } = await empty(root, item);
    removed.push(...gone);
    if (changed) {
      emptied.push(item);
    }
  }
  emptied.push(...(await dropKeys(root, list.strip.config)));
  const repo = await templateRepo(root);
  const relinked = repo ? await relink(root, removed, repo) : [];
  return { removed, emptied, relinked };
}

if (import.meta.main) {
  const root = process.cwd();
  const remote = Bun.spawnSync(['git', 'remote', 'get-url', 'origin'], { cwd: root });
  const why = await refusal(root, remote.exitCode === 0 ? `${remote.stdout}` : null);
  if (why) {
    console.error(`kickoff-strip: ${why}`);
    process.exit(1);
  }
  const { removed, emptied, relinked } = await strip(root);
  console.log(`Removed ${removed.length} paths.`);
  console.log(`Emptied: ${emptied.join(', ') || 'nothing'}.`);
  console.log(`Linked ${relinked.length} docs to Clutch on GitHub: ${relinked.join(', ')}`);
}
