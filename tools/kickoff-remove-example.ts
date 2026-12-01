import { existsSync } from 'node:fs';
import { readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { defaultBranchBase } from '@tools/check-base';
import { starterAt } from '@tools/kickoff-strip';
import { isMap, isSeq, parseDocument } from 'yaml';

/**
 * Removes the template's notes example, the second step of kickoff, in one
 * command: `packages/notes`, `features/notes`, and every place that wires them
 * in. The tree that it leaves typechecks, and its home route shows a
 * placeholder screen until the first feature takes it over.
 *
 * It refuses unless the base of the branch is the template's starter
 * (`starterAt` in tools/kickoff-strip.ts): the notes removal reaches `main`
 * with the strip and the first feature, in one pull request. Each edit names
 * the text it expects, and throws when the template has drifted from it, so a
 * template change that breaks the removal fails the weekly kickoff proof
 * (tools/kickoff-proof.ts) by name. A second run changes nothing.
 */

/** The folders of the example. */
export const exampleFolders = ['packages/notes', 'features/notes'];

/** A path inside the example. */
const inExample = /\b(?:packages|features)\/notes(?:\/|$)/u;

/** An import of the example's code. */
const importsExample = /from '@(?:repo|features)\/notes\//u;

/** `text` without the one line that `line` matches. Throws when no line matches. */
function dropLine(file: string, text: string, line: RegExp) {
  const lines = text.split('\n');
  const at = lines.findIndex((candidate) => line.test(candidate));
  if (at === -1) {
    throw new Error(`${file}: no line matches ${line}. The template changed: update this edit.`);
  }
  return lines.toSpliced(at, 1).join('\n');
}

/** `text` with `from` replaced by `to` once. Throws when `from` is missing. */
function replaceOnce(file: string, text: string, from: string | RegExp, to: string) {
  const found = typeof from === 'string' ? text.includes(from) : from.test(text);
  if (!found) {
    throw new Error(`${file}: ${String(from)} is missing. The template changed: update this edit.`);
  }
  return text.replace(from, to);
}

const json = (text: string) => JSON.parse(text) as Record<string, unknown>;
const jsonText = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

/** A tsconfig without its references to the example. */
function tsconfigWithout(text: string) {
  const config = json(text) as { references?: Array<{ path: string }> };
  if (config.references) {
    config.references = config.references.filter((reference) => !inExample.test(reference.path));
  }
  return jsonText(config);
}

/** A package.json without its dependencies on the example. */
function manifestWithout(text: string) {
  const manifest = json(text) as Record<string, Record<string, string> | undefined>;
  for (const field of ['dependencies', 'devDependencies']) {
    for (const name of ['@repo/notes', '@features/notes']) {
      delete manifest[field]?.[name];
    }
  }
  return jsonText(manifest);
}

/** A package list that `nx sync` generates, without the example's client or server. */
function packageListWithout(file: string, text: string) {
  const listed = dropLine(file, text, importsExample);
  return replaceOnce(
    file,
    listed,
    /,\s*notes(?:Client|Server)\b|\bnotes(?:Client|Server),\s*/u,
    '',
  );
}

/** The native home screen until the first feature takes it over. */
const nativeHome = `/** The home screen until the first feature takes it over. */
const Home = Native.component({
  name: 'Home',
  model: Schema.Null,
  message: Schema.Never,
  reads: nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    Screen(h).children(h.view.style({ padding: 32 }).children(Heading(h).children('Home'))),
});

`;

/** Each file the removal edits, and its edit. A file that does not exist is skipped. */
const edits: Record<string, (text: string, file: string) => string> = {
  'packages/application/ui/routes.ts': (text, file) =>
    dropLine(file, text, /^\s*Notes: Route\.make\('\/notes'/u),
  'oxlint.config.ts': (text, file) => replaceOnce(file, text, /\n\s*'\/notes': \{[^}]*\},/u, ''),
  'apps/web/lib/packages.ts': packageListWithout,
  'apps/native/lib/packages.ts': packageListWithout,
  'apps/api/src/packages.ts': packageListWithout,
  'apps/web/src/app.ts': (text, file) =>
    replaceOnce(
      file,
      dropLine(file, dropLine(file, text, importsExample), /^\s*Notes: \(\{ search \}\) =>/u),
      'Home: () => Home(h, {}),',
      'Home: () => Screen(h).children(h.h1.children(appName)),',
    ),
  'apps/native/src/app.ts': (text, file) =>
    replaceOnce(
      file,
      dropLine(file, dropLine(file, text, importsExample), /^\s*Notes: \(\{ search \}\) =>/u),
      'const Message = UiSchema.TaggedEnum({',
      `${nativeHome}const Message = UiSchema.TaggedEnum({`,
    ),
  'apps/api/src/main.ts': (text, file) =>
    replaceOnce(
      file,
      dropLine(file, text, importsExample),
      'Layer.provide(WebhookSignatureLive), ',
      '',
    ),
  'apps/api/src/test/socket.ts': (text, file) =>
    dropLine(
      file,
      dropLine(file, text, importsExample),
      /^\s*Layer\.provide\(WebhookSignatureTest\),$/u,
    ),
  'docs/contributing/architecture/primitives.yaml': (text) => {
    const doc = parseDocument(text);
    const primitives = doc.get('primitives', true);
    if (isSeq(primitives)) {
      primitives.items = primitives.items.filter((item) => {
        const code = isMap(item) ? item.get('code', true) : null;
        return !(isSeq(code) && code.items.some((entry) => inExample.test(String(entry))));
      });
    }
    return doc.toString();
  },
  '.agents/skills/verify/verification.json': (text) => {
    const config = json(text) as { flows: Record<string, { paths?: Array<string> }> };
    config.flows = Object.fromEntries(
      Object.entries(config.flows).filter(
        ([, flow]) => !flow.paths?.some((entry) => inExample.test(entry)),
      ),
    );
    return jsonText(config);
  },
  // Each bullet that links a notes journey, with its continuation lines.
  '.agents/skills/verify/features/README.md': (text) =>
    text.replaceAll(/^- [^\n]*\b(?:features|packages)\/notes\/[^\n]*\n(?: {2}[^\n]*\n)*/gmu, ''),
};

/** Files whose tests only exercise the example. */
const exampleTests = ['apps/native/src/app.test.ts'];

/** Each tsconfig and package.json that may name the example. */
async function manifests(root: string) {
  const found = ['tsconfig.json'];
  for await (const file of new Bun.Glob('apps/*/{tsconfig*.json,package.json}').scan({
    cwd: root,
  })) {
    found.push(file);
  }
  return found.toSorted();
}

/** Every file outside the example, node_modules and Markdown that still imports or names it. */
async function leftovers(root: string) {
  const left: Array<string> = [];
  const scan = new Bun.Glob('{apps,packages,features,tools}/**/*.{ts,tsx,json}').scan({
    cwd: root,
  });
  for await (const file of scan) {
    if (file.includes('node_modules/') || file.includes('out-tsc/') || inExample.test(file)) {
      continue;
    }
    const text = await readFile(path.join(root, file), 'utf-8');
    if (/@(?:repo|features)\/notes\b/u.test(text)) {
      left.push(file);
    }
  }
  return left.toSorted();
}

/** Removes the notes example from `root`. Returns the paths it changed; none when it is gone already. */
export async function removeExample(root: string) {
  if (!exampleFolders.some((folder) => existsSync(path.join(root, folder)))) {
    return [];
  }
  const changed: Array<string> = [];
  const write = async (file: string, next: string, text: string) => {
    if (next !== text) {
      await writeFile(path.join(root, file), next);
      changed.push(file);
    }
  };
  // Read and edit every file before the first write, so a drifted anchor changes nothing.
  const planned: Array<[string, string, string]> = [];
  for (const [file, edit] of Object.entries(edits)) {
    const full = path.join(root, file);
    if (existsSync(full)) {
      const text = await readFile(full, 'utf-8');
      planned.push([file, edit(text, file), text]);
    }
  }
  for (const file of await manifests(root)) {
    const text = await readFile(path.join(root, file), 'utf-8');
    planned.push([
      file,
      file.endsWith('package.json') ? manifestWithout(text) : tsconfigWithout(text),
      text,
    ]);
  }
  for (const [file, next, text] of planned) {
    await write(file, next, text);
  }
  for (const item of [...exampleFolders, ...exampleTests]) {
    if (existsSync(path.join(root, item))) {
      await rm(path.join(root, item), { recursive: true, force: true });
      changed.push(item);
    }
  }
  const left = await leftovers(root);
  if (left.length > 0) {
    throw new Error(
      `These files still import the notes example. Add an edit for each: ${left.join(', ')}`,
    );
  }
  return changed;
}

/** Runs a command in `root` and throws with its output when it fails. */
function step(root: string, command: Array<string>) {
  const run = Bun.spawnSync(command, { cwd: root, stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) {
    throw new Error(
      `${command.join(' ')} failed:\n${run.stderr.toString() || run.stdout.toString()}`,
    );
  }
}

if (import.meta.main) {
  const root = process.cwd();
  const base = defaultBranchBase(root);
  if (!base || !(await starterAt(root, base))) {
    console.error(
      'kickoff-remove-example: the base of this branch is not the template starter, so the notes example is not removed here. It goes with the strip and the first feature, in the first pull request of a project made with `gh repo create --template`.',
    );
    process.exit(1);
  }
  const changed = await removeExample(root);
  if (changed.length === 0) {
    console.log('The notes example is gone already. Nothing changed.');
    process.exit(0);
  }
  // The workspace lost two packages: refresh the lockfile, the contract snapshot and the format.
  step(root, [process.execPath, 'install']);
  step(root, [process.execPath, 'tools/check-contract.ts', '--write']);
  const formatted = changed.filter((file) => existsSync(path.join(root, file)));
  step(root, [process.execPath, 'x', 'oxfmt', '--no-error-on-unmatched-pattern', ...formatted]);
  console.log(`Removed the notes example. Changed ${changed.length} paths:`);
  for (const file of changed) {
    console.log(`  ${file}`);
  }
  console.log(
    'The home route shows a placeholder. Generate the first feature next, and point Home at it.',
  );
}
