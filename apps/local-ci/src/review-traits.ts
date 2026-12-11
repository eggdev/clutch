import path from 'node:path';

import { parse } from 'yaml';

const typescriptFile = /\.[cm]?tsx?$/u;
const traitsManifest = '.clutch/effect-traits.yaml';
const traitsDir = '.agents/traits';

type TraitsManifest = {
  heldBy?: globalThis.Record<string, string>;
};

export function heldTraitNames(manifestText: string | null): Set<string> {
  if (!manifestText) {
    return new Set();
  }
  const parsed = parse(manifestText) as TraitsManifest | null;
  if (!parsed || typeof parsed !== 'object' || !parsed.heldBy) {
    return new Set();
  }
  return new Set(Object.keys(parsed.heldBy));
}

async function gitOptional(mirror: string, args: ReadonlyArray<string>): Promise<string | null> {
  const child = Bun.spawn(['git', '--git-dir', mirror, ...args], {
    stdout: 'pipe',
    stderr: 'pipe',
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  const [out, exit] = await Promise.all([new Response(child.stdout).text(), child.exited]);
  return exit === 0 ? out : null;
}

export async function selectTraits(
  mirror: string,
  base: string,
  files: ReadonlyArray<string>,
): Promise<string | null> {
  if (!files.some((file) => typescriptFile.test(file))) {
    return null;
  }

  const listing = await gitOptional(mirror, [
    'ls-tree',
    '--name-only',
    base,
    '--',
    `${traitsDir}/`,
  ]);
  if (!listing) {
    return null;
  }

  const traitFiles = listing
    .split('\n')
    .map((line) => line.trim())
    .filter((file) => file.endsWith('.md'))
    .toSorted();

  if (traitFiles.length === 0) {
    return null;
  }

  const manifestText = await gitOptional(mirror, ['show', `${base}:${traitsManifest}`]);
  const held = heldTraitNames(manifestText);
  const selected = traitFiles.filter((file) => !held.has(path.basename(file, '.md')));

  if (selected.length === 0) {
    return null;
  }

  const bodies = await Promise.all(
    selected.map(async (file) => {
      const content = await gitOptional(mirror, ['show', `${base}:${file}`]);
      return content ? `## ${path.basename(file, '.md')}\n\n${content.trim()}` : null;
    }),
  );

  const sections = bodies.filter((body): body is string => body !== null);
  if (sections.length === 0) {
    return null;
  }

  return [
    '# Coding traits for this diff',
    '',
    `${sections.length} judgment traits apply to TypeScript changes in this diff (mechanically linted traits in ${traitsManifest} are omitted). Report trait violations as \`note\` findings unless a rule in matched-rules.md elevates them.`,
    '',
    ...sections,
    '',
  ].join('\n');
}
