import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { parse } from 'yaml';

/**
 * Compiles a surface-scoped design context brief from the repository's genome,
 * spatial archetypes, co-located presentation contracts, active taste ledger
 * entries, permanent feel specimens, and project invariants. Read-only: it
 * parses source files as text/YAML and executes no repository code.
 */

export type DesignPlatform = 'web' | 'native' | 'all';
export type DesignTask = 'edit' | 'propose' | 'review';

export type DesignContextOptions = {
  readonly surface?: string;
  readonly screen?: string;
  readonly archetype?: string;
  readonly platform?: DesignPlatform;
  readonly task?: DesignTask;
};

type GenomeSummary = {
  readonly visualThesis: string;
  readonly signatureMoments: ReadonlyArray<string>;
  readonly platformIdioms: ReadonlyArray<string>;
};

type ArchetypeSummary = {
  readonly id: string;
  readonly whatLeads: string;
  readonly directManipulation: string;
  readonly deleteChrome: string;
  readonly chromeBudget: string;
  readonly returnContinuity: string;
};

type PresentationSummary = {
  readonly file: string;
  readonly record: string;
  readonly archetype: string;
  readonly lead: ReadonlyArray<string>;
  readonly secondary: ReadonlyArray<string>;
  readonly chromeDeleted: ReadonlyArray<string>;
  readonly detailOpensAs: { readonly web?: string; readonly native?: string };
  readonly specimen?: string;
};

type TasteEntrySummary = {
  readonly id: string;
  readonly file: string;
  readonly title: string;
  readonly surfaces: ReadonlyArray<string>;
  readonly archetypes: ReadonlyArray<string>;
  readonly platforms: ReadonlyArray<string>;
  readonly source: string;
  readonly before: string;
  readonly after: string;
  readonly principle: string;
  readonly score: number;
};

type SpecimenSummary = {
  readonly id: string;
  readonly file: string;
  readonly title: string;
  readonly surfaces: ReadonlyArray<string>;
  readonly archetypes: ReadonlyArray<string>;
  readonly spring: string;
  readonly returnSpring?: string;
  readonly haptics: ReadonlyArray<string>;
  readonly interruptible: boolean;
  readonly invariants: ReadonlyArray<string>;
};

export type DesignContextPack = {
  readonly schemaVersion: 1;
  readonly task: DesignTask;
  readonly platform: DesignPlatform;
  readonly surface: string | null;
  readonly screen: string | null;
  readonly genome: GenomeSummary | null;
  readonly archetype: ArchetypeSummary | null;
  readonly uxScreen: string | null;
  readonly invariants: ReadonlyArray<string>;
  readonly presentations: ReadonlyArray<PresentationSummary>;
  readonly taste: ReadonlyArray<TasteEntrySummary>;
  readonly specimens: ReadonlyArray<SpecimenSummary>;
  readonly checklist: ReadonlyArray<string>;
  readonly gaps: ReadonlyArray<string>;
};

const MAX_TASTE_ENTRIES = 5;

function readIfExists(file: string): string | null {
  return existsSync(file) ? readFileSync(file, 'utf-8') : null;
}

function sectionOf(markdown: string, heading: string): string {
  const lines = markdown.split(/\r?\n/u);
  const start = lines.findIndex((line) => line.trim().startsWith(`## ${heading}`));
  if (start === -1) {
    return '';
  }
  const end = lines.findIndex((line, index) => index > start && line.startsWith('## '));
  return lines
    .slice(start + 1, end === -1 ? undefined : end)
    .join('\n')
    .replaceAll(/<!--[\s\S]*?-->/gu, '')
    .trim();
}

function tableRows(section: string): string[][] {
  const lines = section
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('|'));
  if (lines.length < 3) {
    return [];
  }
  return lines.slice(2).map((line) =>
    line
      .replace(/^\|/u, '')
      .replace(/\|$/u, '')
      .split('|')
      .map((cell) => cell.trim()),
  );
}

function stringList(value: unknown): string[] {
  if (!globalThis.Array.isArray(value)) {
    return [];
  }
  const out: string[] = [];
  for (const item of value) {
    if (typeof item === 'string' && item.trim()) {
      out.push(item.trim());
    }
  }
  return out;
}

function stringArrayLiteral(source: string, key: string): string[] {
  const match = new RegExp(String.raw`\b${key}\s*:\s*\[([^\]]*)\]`, 'u').exec(source);
  if (!match?.[1]) {
    return [];
  }
  const items: string[] = [];
  for (const literal of match[1].matchAll(/['"]([^'"]+)['"]/gu)) {
    if (literal[1]) {
      items.push(literal[1]);
    }
  }
  return items;
}

function readGenome(root: string, platform: DesignPlatform, gaps: string[]): GenomeSummary | null {
  const text = readIfExists(path.join(root, 'docs/design/genome.md'));
  if (text === null) {
    gaps.push('Missing docs/design/genome.md.');
    return null;
  }
  const visualThesis = sectionOf(text, 'Visual thesis').replaceAll(/\s+/gu, ' ');
  const signatureMoments = tableRows(sectionOf(text, 'Signature moments'))
    .filter((cells) => cells[0] && cells[2])
    .map((cells) => `${cells[0]} (${cells[1]}): ${cells[2]}. Protect: ${cells[3] ?? 'always'}`);
  const bullets: string[] = [];
  for (const raw of sectionOf(text, 'Platform idioms').split('\n')) {
    const trimmed = raw.trim();
    if (!trimmed) {
      continue;
    }
    if (trimmed.startsWith('- ')) {
      bullets.push(trimmed);
    } else if (bullets.length > 0 && /^\s+/u.test(raw)) {
      bullets[bullets.length - 1] = `${bullets.at(-1)} ${trimmed}`;
    }
  }
  const idiomLines = bullets
    .filter((line) => {
      if (platform === 'web') {
        return !/^-\s+\*\*iOS:/iu.test(line);
      }
      if (platform === 'native') {
        return !/^-\s+\*\*Web:/iu.test(line);
      }
      return true;
    })
    .map((line) => line.slice(2));
  return { visualThesis, signatureMoments, platformIdioms: idiomLines };
}

function readArchetypes(root: string, gaps: string[]): ArchetypeSummary[] {
  const text = readIfExists(path.join(root, 'docs/design/archetypes.md'));
  if (text === null) {
    gaps.push('Missing docs/design/archetypes.md.');
    return [];
  }
  return tableRows(sectionOf(text, 'Canonical archetypes'))
    .filter((cells) => cells.length >= 6 && cells[0])
    .map((cells) => ({
      id: (cells[0] ?? '').replaceAll('`', '').trim(),
      whatLeads: cells[1] ?? '',
      directManipulation: cells[2] ?? '',
      deleteChrome: cells[3] ?? '',
      chromeBudget: cells[4] ?? '',
      returnContinuity: cells[5] ?? '',
    }));
}

function readPresentations(root: string): PresentationSummary[] {
  const packagesDir = path.join(root, 'packages');
  if (!existsSync(packagesDir)) {
    return [];
  }
  const found: PresentationSummary[] = [];
  for (const entry of readdirSync(packagesDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === 'sync') {
      continue;
    }
    const rel = `packages/${entry.name}/contract/presentation.ts`;
    const source = readIfExists(path.join(root, rel));
    if (source === null) {
      continue;
    }
    const archetype = /\barchetype\s*:\s*['"]([^'"]+)['"]/u.exec(source)?.[1];
    if (!archetype) {
      continue;
    }
    const recordMatch = /presentation\(\s*(\w+)/u.exec(source)?.[1] ?? entry.name;
    const recordName = recordMatch.replace(/Record$/u, '');
    const specimen = /\bspecimen\s*:\s*['"]([^'"]+)['"]/u.exec(source)?.[1];
    const webDetail = /\bweb\s*:\s*['"]([^'"]+)['"]/u.exec(source)?.[1];
    const nativeDetail = /\bnative\s*:\s*['"]([^'"]+)['"]/u.exec(source)?.[1];
    found.push({
      file: rel,
      record: recordName,
      archetype,
      lead: stringArrayLiteral(source, 'lead'),
      secondary: stringArrayLiteral(source, 'secondary'),
      chromeDeleted: stringArrayLiteral(source, 'chromeDeleted'),
      detailOpensAs: {
        ...(webDetail === undefined ? {} : { web: webDetail }),
        ...(nativeDetail === undefined ? {} : { native: nativeDetail }),
      },
      ...(specimen === undefined ? {} : { specimen }),
    });
  }
  return found.toSorted((a, b) => a.file.localeCompare(b.file));
}

function isPlainObject(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null && !globalThis.Array.isArray(value);
}

function parseFrontmatter(
  source: string,
): { meta: globalThis.Record<string, unknown>; body: string } | null {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/u.exec(source);
  if (!match?.[1]) {
    return null;
  }
  const parsed: unknown = parse(match[1]);
  if (!isPlainObject(parsed)) {
    return null;
  }
  return { meta: parsed, body: source.slice(match[0].length) };
}

function matchesToken(candidate: string, query: string): boolean {
  const a = candidate.toLowerCase();
  const b = query.toLowerCase();
  return a === b || a.includes(b) || b.includes(a);
}

function readTasteEntries(
  root: string,
  query: { surface?: string; archetype?: string; platform: DesignPlatform },
  gaps: string[],
): TasteEntrySummary[] {
  const dir = path.join(root, 'docs/design/taste');
  if (!existsSync(dir)) {
    gaps.push('Missing docs/design/taste/ directory.');
    return [];
  }
  const entries: TasteEntrySummary[] = [];
  for (const file of readdirSync(dir)
    .filter((name) => name.endsWith('.md') && name !== 'README.md')
    .toSorted()) {
    const parsed = parseFrontmatter(readFileSync(path.join(dir, file), 'utf-8'));
    if (!parsed || parsed.meta['status'] !== 'active') {
      continue;
    }
    const surfaces = stringList(parsed.meta['surfaces']);
    const archetypes = stringList(parsed.meta['archetypes']);
    const platforms = stringList(parsed.meta['platforms']);
    if (query.platform !== 'all' && platforms.length > 0 && !platforms.includes(query.platform)) {
      continue;
    }
    let score = 1;
    if (query.surface && surfaces.some((item) => matchesToken(item, query.surface ?? ''))) {
      score += 4;
    }
    if (query.archetype && archetypes.includes(query.archetype)) {
      score += 3;
    }
    if (query.platform !== 'all' && platforms.includes(query.platform)) {
      score += 1;
    }
    entries.push({
      id: typeof parsed.meta['id'] === 'string' ? parsed.meta['id'] : file,
      file: `docs/design/taste/${file}`,
      title: typeof parsed.meta['title'] === 'string' ? parsed.meta['title'] : file,
      surfaces,
      archetypes,
      platforms,
      source: typeof parsed.meta['source'] === 'string' ? parsed.meta['source'] : '',
      before: sectionOf(parsed.body, 'Before').replaceAll(/\s+/gu, ' '),
      after: sectionOf(parsed.body, 'After').replaceAll(/\s+/gu, ' '),
      principle: sectionOf(parsed.body, 'Principle').replaceAll(/\s+/gu, ' '),
      score,
    });
  }
  return entries
    .toSorted((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, MAX_TASTE_ENTRIES);
}

function readSpecimens(
  root: string,
  query: { surface?: string; archetype?: string; linkedIds: ReadonlySet<string> },
  gaps: string[],
): SpecimenSummary[] {
  const dir = path.join(root, 'docs/design/specimens');
  if (!existsSync(dir)) {
    gaps.push('Missing docs/design/specimens/ directory.');
    return [];
  }
  const matches: SpecimenSummary[] = [];
  for (const file of readdirSync(dir)
    .filter((name) => name.endsWith('.yaml') || name.endsWith('.yml'))
    .toSorted()) {
    const parsed: unknown = parse(readFileSync(path.join(dir, file), 'utf-8'));
    if (!isPlainObject(parsed)) {
      continue;
    }
    const data = parsed;
    const id = typeof data['id'] === 'string' ? data['id'] : file.replace(/\.ya?ml$/u, '');
    const surfaces = stringList(data['surfaces']);
    const archetypes = stringList(data['archetypes']);
    const surfaceHit =
      !query.surface || surfaces.some((item) => matchesToken(item, query.surface ?? ''));
    const archetypeHit = !query.archetype || archetypes.includes(query.archetype);
    if (!query.linkedIds.has(id) && !surfaceHit && !archetypeHit) {
      continue;
    }
    const rawHaptics = isPlainObject(data['haptics']) ? data['haptics'] : {};
    const haptics = Object.entries(rawHaptics).map(([slot, cue]) => `${slot}: ${String(cue)}`);
    const gesture = isPlainObject(data['gesture']) ? data['gesture'] : {};
    matches.push({
      id,
      file: `docs/design/specimens/${file}`,
      title: typeof data['title'] === 'string' ? data['title'] : id,
      surfaces,
      archetypes,
      spring: typeof data['spring'] === 'string' ? data['spring'] : 'snappy',
      ...(typeof data['returnSpring'] === 'string' ? { returnSpring: data['returnSpring'] } : {}),
      haptics,
      interruptible: Boolean(gesture['interruptible']),
      invariants: stringList(data['invariants']),
    });
  }
  return matches;
}

function readInvariants(root: string): string[] {
  const text = readIfExists(path.join(root, 'docs/contributing/project-intent.md'));
  if (text === null) {
    return [];
  }
  return sectionOf(text, 'Hard invariants')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /^(?:\d+[.)]|[-*])\s+/u.test(line));
}

function readUxScreen(
  root: string,
  surface: string | undefined,
  screen: string | undefined,
): string | null {
  const text = readIfExists(path.join(root, 'docs/design/ux.md'));
  if (!text) {
    return null;
  }
  const needle = (surface ?? screen ?? '').toLowerCase();
  if (!needle) {
    return null;
  }
  const lines = sectionOf(text, 'Screens')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('|') && !line.startsWith('| ---'));
  return lines.find((line) => line.toLowerCase().includes(needle)) ?? null;
}

function checklistFor(task: DesignTask): string[] {
  if (task === 'propose') {
    return [
      'Declare each direction spatial archetype and run the subtraction pass.',
      'Use only design-system components, semantic tokens, and named spring presets.',
      'Run Floor review and Art-director critique before asking the owner.',
    ];
  }
  if (task === 'review') {
    return [
      'Check Floor rules: one primary action, labels, contrast, honest states, 44x44 targets.',
      'Check Art-director craft: genome fidelity, taste entries, chrome budget, and leading edges.',
      'Verify filmstrips and optical metrics on phone and desktop before approving.',
    ];
  }
  return [
    'Keep existing signature moments and return continuity intact.',
    'Follow platformIdioms metadata instead of forcing literal web-native clones.',
    'Run `mise exec -- bun run clutch design audit` and `auditOptics` after visible edits.',
  ];
}

/** Compiles a scoped design brief for an agent task without mutating the repo. */
export function compileDesignContext(
  root: string,
  options: DesignContextOptions = {},
): DesignContextPack {
  const task: DesignTask = options.task ?? 'edit';
  const platform: DesignPlatform = options.platform ?? 'all';
  const gaps: string[] = [];

  const genome = readGenome(root, platform, gaps);
  const archetypes = readArchetypes(root, gaps);
  const allPresentations = readPresentations(root);
  const queryText = [options.surface, options.screen].filter(Boolean).join(' ').toLowerCase();
  const presentations = queryText
    ? allPresentations.filter(
        (item) =>
          matchesToken(item.record, queryText) ||
          matchesToken(item.file, queryText) ||
          (options.archetype ? item.archetype === options.archetype : false),
      )
    : allPresentations;
  const effectiveArchetypeId =
    options.archetype ?? presentations[0]?.archetype ?? archetypes[0]?.id;
  const archetype = archetypes.find((item) => item.id === effectiveArchetypeId) ?? null;
  const linkedSpecimens = new Set(
    presentations.flatMap((item) => (item.specimen ? [item.specimen] : [])),
  );
  const taste = readTasteEntries(
    root,
    {
      ...(options.surface === undefined ? {} : { surface: options.surface }),
      ...(archetype === null ? {} : { archetype: archetype.id }),
      platform,
    },
    gaps,
  );
  const specimens = readSpecimens(
    root,
    {
      ...(options.surface === undefined ? {} : { surface: options.surface }),
      ...(archetype === null ? {} : { archetype: archetype.id }),
      linkedIds: linkedSpecimens,
    },
    gaps,
  );

  return {
    schemaVersion: 1,
    task,
    platform,
    surface: options.surface ?? null,
    screen: options.screen ?? null,
    genome,
    archetype,
    uxScreen: readUxScreen(root, options.surface, options.screen),
    invariants: readInvariants(root),
    presentations,
    taste,
    specimens,
    checklist: checklistFor(task),
    gaps,
  };
}
