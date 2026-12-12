import { lstat, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { LineCounter, isMap, isSeq, parseDocument } from 'yaml';

const intent = 'docs/contributing/project-intent.md';
const registry = 'docs/contributing/architecture/primitives.yaml';
const remedies = {
  'header-alignment':
    'Left-align the shared title at the leading edge. Check narrow and long titles.',
  'assistant-header':
    'Keep chat header-free. Move conversation actions into the thread or composer.',
  'mobile-detail':
    'Try a form sheet from lists and chat. Preserve the source, permissions and pending edits.',
  'row-actions':
    'Give editable properties direct controls and a keyboard and touch equivalent for row actions.',
  'return-state':
    'Restore the query, focus, draft and position on return. Reset only on a deliberate context change.',
  'gesture-access':
    'Keep scrolling and platform back gestures usable. Pair swipes with a visible control and protect unsaved edits.',
} as const;
type Rule = keyof typeof remedies;
type Location = { file: string; line: number };
type Invariant = Location & {
  summary: string;
  id?: string;
  journey?: string;
  docs?: string[];
  proof?: string[];
};
type Finding = Location & { id: Rule; source: 'guidance' | 'implementation'; remedy: string };
type Evidence = Location & { topic: Rule };
type Source = 'guidance' | 'implementation' | 'tests';

const review = [
  'Static leads only. Trace the shared component and both entry points before changing a rule.',
  'Preserve project guarantees. Compare each invariant with its journey and run the relevant checks.',
  'Inspect phone and desktop, including keyboard, swipe, canceled dismissal, scroll return and failed saves. No tests ran in this audit.',
];

/** Only active product guidance, UI source and tests. Skip generated trees and private benchmark outputs. */
const roots = new Set([
  'docs',
  'features',
  'apps',
  'packages',
  'src',
  'app',
  'components',
  'tests',
  'e2e',
  '.agents',
  'web',
  'native',
]);
const ignore = new Set([
  'node_modules',
  'dist',
  'build',
  'coverage',
  'out-tsc',
  'generated',
  'vendor',
  'fixtures',
  '__snapshots__',
  'product-benchmarks',
  'benchmarks',
  'proposals',
  'decisions',
  'test-results',
]);
function classify(file: string): Source | undefined {
  if (
    /^(?:AGENTS|DESIGN|KICKOFF)\.md$/u.test(file) ||
    file === intent ||
    file === registry ||
    /^(?:docs\/(?:design\/|principles\/product-bar|contributing\/review)|\.agents\/skills\/(?:kickoff|design-proposal|verify)\/).*\.md$/u.test(
      file,
    )
  ) {
    return 'guidance';
  }
  if (
    /^(?:docs|\.agents|apps\/(?:cli|api|local-ci))\/|\/gallery[-/]|\.d\.ts$|\.meta\.ts$/u.test(file)
  ) {
    return;
  }
  if (
    file.startsWith('packages/design-system/') &&
    !/overlay|drawer|header|navigation|shell|sheet|screen|chat|assistant|row|list|toolbar|detail/iu.test(
      file,
    )
  ) {
    return;
  }
  if (!/\.(?:[cm]?[jt]sx?|css|swift|kt|vue|svelte|html?|dart|ya?ml)$/u.test(file)) {
    return;
  }
  if (/(?:^|\/)(?:journeys|__tests__|tests|e2e)\/|\.(?:test|spec|journey|pw)\./u.test(file)) {
    return 'tests';
  }
  if (/\.ya?ml$/u.test(file)) {
    return;
  }
  if (
    /^(?:features|packages)\//u.test(file) &&
    !/\/(?:web|ui|screens|native|components|design-system)\//u.test(file)
  ) {
    return;
  }
  if (!file.includes('/') && !/^(?:app|index|main)\./iu.test(file)) {
    return;
  }
  return 'implementation';
}

function centeredTitle(line: string, docs: boolean, block: string) {
  if (docs) {
    return /(?:title|heading|header)s?\b.{0,45}\b(?:in the middle|cent(?:er|re)(?:ed|d)?)\b|\bcent(?:er|re)(?:ed|d)?\b.{0,30}\b(?:titles?|headers?|headings?)\b/iu.test(
      line,
    );
  }
  if (/headerTitleAlign\s*:\s*['"]center|centerTitle\s*:\s*true/iu.test(line)) {
    return true;
  }
  return (
    /(?:justify-?content|text-?align)\s*:\s*(?:\{\s*default:\s*)?['"]?center|(?:text|justify)-center/iu.test(
      line,
    ) &&
    /\b(?:app[-_ ]?bar|tool[-_ ]?bar|(?:app|screen|page|navigation|stack)?header|(?:page|screen|navigation|bar)[-_ ]?title)/iu.test(
      `${block} ${line}`,
    )
  );
}

function mistakeDepth(raw: string, current: number) {
  const heading = /^(#+)\s+(.+)/u.exec(raw);
  const depth = heading?.[1]?.length;
  if (!depth || (current > 0 && depth > current)) {
    return current;
  }
  return /\b(?:mistakes|anti-patterns|what to avoid)\b/iu.test(raw) ? depth : 0;
}

// Track the owning style when a responsive declaration spans several lines.
function styleBlock(current: string, line: string) {
  if (/^\s{0,2}(?:[\w-]+\s*:|[.#]?[\w-]+)\s*\{\s*$/u.test(line)) {
    return line;
  }
  return /^\s{0,2}\}/u.test(line) ? '' : current;
}

function signals(file: string, line: string, source: Source, block: string): Rule[] {
  const hits: Rule[] = [];
  const docs = source === 'guidance';
  if (
    docs &&
    /\b(?:avoid|never|remove|reject|flag|without|no|not|don't|don’t|instead of)\b/iu.test(line)
  ) {
    return hits;
  }
  if (centeredTitle(line, docs, block)) {
    hits.push('header-alignment');
  }
  if (
    docs
      ? /(?:every|all) screens?.{0,36}(?:must |always )?(?:have|has|show|include|use|require)s? (?:a |the )?(?:shared )?header|(?:assistant|chat|conversation).{0,35}(?:has|have|needs?|shows?|requires?|uses?|includes?) (?:a |the )?(?:shared )?header/iu.test(
          line,
        )
      : /chat|assistant|conversation/iu.test(file) &&
        /<(?:(?:App|Page|Screen|Chat|Conversation)?Header\b|header\b)|headerShown\s*:\s*true|\bheading\(\)|\b(?:styles|s)\.header(?:\.view)?\)\)?\.children\(/u.test(
          line,
        )
  ) {
    hits.push('assistant-header');
  }
  if (
    docs
      ? /(?:mobile|phone|native).{0,65}(?:detail|record|item).{0,45}(?:full[- ](?:screen|page)|separate page|new route)|(?:detail|record|item).{0,45}(?:full[- ](?:screen|page)|separate page|new route).{0,45}(?:phone|mobile|native)/iu.test(
          line,
        )
      : /native|mobile|phone|ios|android/iu.test(file) &&
        /(?:push|navigate|fullScreenCover|presentation).{0,65}detail|detail.{0,65}(?:fullScreen|\.push\()/iu.test(
          line,
        )
  ) {
    hits.push('mobile-detail');
  }
  if (
    docs
      ? /hover[- ]only|(?:only|exclusively) on hover|(?:row|property|status|assignee).{0,28}(?:non-interactive|display[- ]only|passive|static icons)/iu.test(
          line,
        )
      : !(
          /(?:focus-within|focus-visible|group-focus-within):/u.test(line) &&
          /(?:pointer-coarse|any-pointer-coarse):/u.test(line)
        ) &&
        /group-hover:(?:opacity-100|visible|flex|block)|(?:row|actions?).{0,16}:hover.{0,48}(?:display|opacity|visibility)/iu.test(
          line,
        )
  ) {
    hits.push('row-actions');
  }
  if (
    docs
      ? /(?:reset|clear|discard).{0,28}(?:scroll|query|draft|position|filter).{0,36}(?:on return|on back|when returning|on dismissal)/iu.test(
          line,
        )
      : /scrollTo\(\s*0,\s*0\)|scrollTop\s*=\s*0\b|scrollToOffset\(\{\s*offset:\s*0\b/u.test(line)
  ) {
    hits.push('return-state');
  }
  if (
    docs
      ? /(?:swipe|gesture)[- ]only|(?:disable|block) (?:all |native )?(?:scrolling|back gestures)/iu.test(
          line,
        )
      : !/\b(?:handle|grip|dragHandle)\b/iu.test(`${block} ${line}`) &&
        /(?:gestureEnabled|scrollEnabled)\s*[:=]\s*\{?false|touch-action:\s*none\b|touchAction:\s*['"]none/u.test(
          line,
        )
  ) {
    hits.push('gesture-access');
  }
  return hits;
}

function intentList(lines: string[]): Invariant[] {
  const found: Invariant[] = [];
  let active = false;
  for (let index = 0; index < lines.length; index++) {
    const text = lines[index] ?? '';
    if (/^#{1,2}\s/u.test(text)) {
      active = /^## Hard invariants\b/iu.test(text);
    }
    if (!active || !/^\s*(?:\d+[.)]|[-*])\s+/u.test(text)) {
      continue;
    }
    const line = index + 1;
    const summary = [text];
    while (/^\s+(?!(?:\d+[.)]|[-*])\s)\S/u.test(lines[index + 1] ?? '')) {
      index++;
      summary.push(lines[index] ?? '');
    }
    found.push({ file: intent, line, summary: summary.join(' ').replaceAll(/\s+/gu, ' ').trim() });
  }
  return found;
}

function declared(source: string, gaps: string[]): Invariant[] {
  const lines = new LineCounter();
  const doc = parseDocument(source, { lineCounter: lines });
  const records = doc.get('invariants');
  if (doc.errors.length || !isSeq(records)) {
    gaps.push(`Check the invariants list in ${registry}. It could not be read.`);
    return [];
  }
  const found: Invariant[] = [];
  for (const entry of records.items) {
    if (
      !isMap(entry) ||
      typeof entry.get('id') !== 'string' ||
      typeof entry.get('summary') !== 'string'
    ) {
      gaps.push(`Incomplete invariant in ${registry}. Check its id and summary.`);
      continue;
    }
    const docs = entry.get('docs');
    const links = isSeq(docs)
      ? docs.items.map((_, i) => docs.get(i)).filter((v): v is string => typeof v === 'string')
      : [];
    const journey = entry.get('journey');
    found.push({
      file: registry,
      line: lines.linePos(entry.range?.[0] ?? 0).line,
      id: String(entry.get('id')),
      summary: String(entry.get('summary')),
      docs: links,
      journey: typeof journey === 'string' ? journey : '',
    });
  }
  return found;
}

const topics: [Rule, RegExp][] = [
  ['header-alignment', /headerTitle|page[- ]?title|screen[- ]?title/iu],
  ['assistant-header', /assistant|conversation|chat/iu],
  ['mobile-detail', /form[- ]?sheet|bottom[- ]?sheet|openDetail|record-detail/iu],
  ['row-actions', /contextmenu|row[- ]?actions?|shift\+f10|longpress/iu],
  ['return-state', /scroll(?:Top|Y|To|Offset|Position)|restoreFocus|toBeFocused/iu],
  ['gesture-access', /swipe|dragTo|touchstart|gestureEnabled/iu],
];

/** Evidence is a reading list. A matching filename or test mention cannot establish runtime behavior. */
export async function designAudit(root: string) {
  const findings: Finding[] = [];
  const invariants: Invariant[] = [];
  const references: Evidence[] = [];
  const coverage = { guidance: 0, implementation: 0, tests: 0, skipped: 0 };
  const gaps: string[] = [];
  const journeys = new Map<string, string[]>();
  const seen = new Set<string>();
  const unsupported = new Map<string, string>();
  let remaining = 64 * 1024 * 1024;
  let entries = 40_000;
  function collectLines(file: string, lines: string[], kind: Exclude<Source, 'tests'>) {
    if (file === intent) {
      invariants.push(...intentList(lines));
    }
    let mistakes = 0;
    let block = '';
    for (const [index, raw] of lines.entries()) {
      const line = index + 1;
      if (kind === 'guidance') {
        mistakes = mistakeDepth(raw, mistakes);
      }
      if (mistakes || raw.length > 1500 || /^\s*(?:\/\/|<!--)/u.test(raw)) {
        continue;
      }
      const clauses = kind === 'guidance' ? raw.split(/[.!?;]\s+/u) : [raw];
      const context = block;
      for (const id of new Set(clauses.flatMap((clause) => signals(file, clause, kind, context)))) {
        findings.push({ file, line, id, source: kind, remedy: remedies[id] });
      }
      if (kind === 'implementation' && /\.(?:[cm]?[jt]s|css|vue|svelte|html?)$/u.test(file)) {
        block = styleBlock(block, raw);
      }
    }
  }
  function inspect(file: string, source: string, kind: Source) {
    if (file === registry) {
      invariants.push(...declared(source, gaps));
      return;
    }
    const lines = source.split(/\r?\n/u);
    if (kind === 'tests') {
      const name =
        /^features\/[^/]+\/journeys\/([^/]+)\.(?:journey\.ts|pw\.ts|maestro\.ya?ml)$/u.exec(
          file,
        )?.[1];
      if (name) {
        journeys.set(name, [...(journeys.get(name) ?? []), file]);
      }
      for (const [topic, pattern] of topics) {
        const index = lines.findIndex((line) => pattern.test(line));
        if (index !== -1) {
          references.push({ file, line: index + 1, topic });
        }
      }
      return;
    }
    collectLines(file, lines, kind);
  }
  async function scan(folder: string) {
    const files = await readdir(path.join(root, folder), { withFileTypes: true });
    for (const item of files.toSorted((a, b) => a.name.localeCompare(b.name, 'en'))) {
      const file = folder ? `${folder}/${item.name}` : item.name;
      if (--entries < 0) {
        return;
      }
      if (item.isDirectory()) {
        if (
          !ignore.has(item.name) &&
          (folder ? !item.name.startsWith('.') : roots.has(item.name))
        ) {
          if (file.split('/').length > 20) {
            coverage.skipped++;
          } else {
            await scan(file);
          }
        }
        continue;
      }
      if (item.isSymbolicLink()) {
        coverage.skipped++;
        continue;
      }
      if (
        /^(?:app|apps|features|src|web|native|components)\/.+\.(?:py|rb|php|erb|heex|java|cs|razor)$/iu.test(
          file,
        )
      ) {
        const ext = path.extname(file);
        if (!unsupported.has(ext)) {
          unsupported.set(ext, file);
        }
      }
      const kind = classify(file);
      if (!kind || !item.isFile()) {
        continue;
      }
      const target = path.join(root, file);
      const { size } = await lstat(target);
      if (size > 512 * 1024 || size > remaining) {
        coverage.skipped++;
        continue;
      }
      remaining -= size;
      const source = await readFile(target, 'utf-8');
      coverage[kind]++;
      seen.add(file);
      inspect(file, source, kind);
    }
  }
  const stat = await lstat(root);
  if (!stat.isDirectory()) {
    throw new Error('Choose a project directory with --root.');
  }
  await scan('');
  for (const item of invariants) {
    if (item.file !== registry) {
      continue;
    }
    item.proof = journeys.get(item.journey ?? '') ?? [];
    if (!item.proof.length) {
      gaps.push(`${item.id}: no journey located for ${item.journey || 'the missing journey ID'}.`);
    }
    if (!item.docs?.length) {
      gaps.push(`${item.id}: no documentation link in the registry.`);
    }
  }
  for (const [ext, file] of unsupported) {
    gaps.push(
      `Inspect ${ext} files manually, including ${file}. This language is outside the scan.`,
    );
  }
  for (const file of [
    'DESIGN.md',
    'docs/design/ux.md',
    'docs/design/interaction-defaults.md',
    intent,
    registry,
  ]) {
    if (!seen.has(file)) {
      gaps.push(`Not scanned or missing: ${file}`);
    }
  }
  if (!invariants.some((item) => item.file === intent)) {
    gaps.push('No hard invariant list found in project intent. Confirm the owner’s guarantees.');
  }
  if (!invariants.some((item) => item.file === registry)) {
    gaps.push('No invariants found in the primitives registry. Map guarantees to journeys.');
  }
  if (!coverage.implementation) {
    gaps.push('No supported UI source found. Inspect the project structure.');
  }
  if (!coverage.tests) {
    gaps.push('No supported tests found. Locate the affected journeys.');
  }
  if (coverage.skipped || entries < 0) {
    gaps.push('Partial scan. Check skipped links, oversized files or traversal limits.');
  }
  const evidence = topics.flatMap(([topic]) =>
    references
      .filter((ref) => ref.topic === topic)
      .toSorted(
        (a, b) => Number(b.file.includes('/journeys/')) - Number(a.file.includes('/journeys/')),
      )
      .slice(0, 3),
  );
  return { schemaVersion: 1, findings, invariants, evidence, coverage, gaps, review };
}
