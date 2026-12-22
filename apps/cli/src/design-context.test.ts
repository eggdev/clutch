import { expect, test } from 'bun:test';

import * as DesignContext from '@/design-context';
import * as DesignContextFormat from '@/design-context-format';
import * as GitRepo from '@/testing/git-repo';

const fixtureFiles = {
  'docs/design/genome.md': [
    '# Product genome',
    '## Visual thesis',
    'Warm paper utility.',
    '## Signature moments',
    '| Moment | Surface | Feel | Protect |',
    '| --- | --- | --- | --- |',
    '| Return | Sheet | Snaps back softly | Keep scroll |',
    '## Platform idioms',
    '- **Web:** Fixed rail with keyboard shortcuts.',
    '- **iOS:** Translucent bottom dock with haptics.',
  ].join('\n'),
  'docs/design/archetypes.md': [
    '# Spatial archetypes',
    '## Canonical archetypes',
    '| Archetype | What leads | Direct manipulation | Delete this chrome | Chrome budget | Return continuity |',
    '| --- | --- | --- | --- | --- | --- |',
    '| `triage-stream` | Subject | Swipe | Card borders | 22% / 18% | Restore row |',
    '| `focus-surface` | Body | Inline edit | Toolbars | 16% / 14% | Restore cursor |',
  ].join('\n'),
  'docs/design/taste/001-list.md': [
    '---',
    'id: T-001',
    'title: List context',
    'surfaces: [collection, row]',
    'archetypes: [triage-stream]',
    'platforms: [web, native]',
    'status: active',
    'source: docs/design/proposals/notes-list.md',
    'date: 2026-12-16',
    '---',
    '## Before',
    'Boxed inputs.',
    '## After',
    'Clean rows.',
    '## Principle',
    'Protect reading space.',
  ].join('\n'),
  'docs/design/taste/002-retired.md': [
    '---',
    'id: T-002',
    'title: Retired rule',
    'surfaces: [collection]',
    'archetypes: [triage-stream]',
    'platforms: [web]',
    'status: superseded',
    'source: docs/design/proposals/notes-list.md',
    'date: 2026-12-10',
    '---',
    '## Before',
    'Old.',
    '## After',
    'New.',
    '## Principle',
    'Ignore superseded.',
  ].join('\n'),
  'docs/design/taste/003-native.md': [
    '---',
    'id: T-003',
    'title: Native sheet',
    'surfaces: [detail]',
    'archetypes: [focus-surface]',
    'platforms: [native]',
    'status: active',
    'source: docs/design/interaction-defaults.md',
    'date: 2026-12-12',
    '---',
    '## Before',
    'Full push.',
    '## After',
    'Form sheet.',
    '## Principle',
    'Preserve list context on phones.',
  ].join('\n'),
  'docs/design/specimens/sheet-dismissal.yaml': [
    'id: sheet-dismissal',
    'title: Sheet dismissal',
    'surfaces: [detail, collection]',
    'archetypes: [triage-stream]',
    'spring: sheet',
    'returnSpring: gestureReturn',
    'haptics:',
    '  dismiss: selection',
    'gesture:',
    '  interruptible: true',
    'invariants:',
    '  - Short pull returns.',
  ].join('\n'),
  'packages/notes/contract/presentation.ts': [
    'export const notePresentation = presentation(noteRecord, {',
    "  archetype: 'triage-stream',",
    "  lead: ['title'],",
    "  secondary: ['updatedAt'],",
    "  chromeDeleted: ['row borders'],",
    "  detailOpensAs: { web: 'side pane', native: 'form sheet' },",
    "  specimen: 'sheet-dismissal',",
    '});',
  ].join('\n'),
  'docs/contributing/project-intent.md':
    '## Hard invariants\n\n1. Never lose an unsaved note draft.\n',
};

test('compileDesignContext scopes genome, archetype, active taste, specimens, and presentations', async () => {
  await using repo = await GitRepo.gitRepo(fixtureFiles, { git: false });

  const webPack = DesignContext.compileDesignContext(repo.root, {
    surface: 'notes',
    platform: 'web',
    task: 'propose',
  });
  expect(webPack.gaps).toEqual([]);
  expect(webPack.archetype?.id).toBe('triage-stream');
  expect(webPack.presentations).toHaveLength(1);
  expect(webPack.presentations[0]?.record).toBe('note');
  expect(webPack.taste.map((entry) => entry.id)).toEqual(['T-001']);
  expect(webPack.genome?.platformIdioms.join(' ')).toContain('Web:');
  expect(webPack.genome?.platformIdioms.join(' ')).not.toContain('iOS:');
  expect(webPack.specimens.map((s) => s.id)).toEqual(['sheet-dismissal']);
  expect(webPack.invariants).toEqual(['1. Never lose an unsaved note draft.']);

  const markdown = DesignContextFormat.formatDesignContext(webPack);
  expect(markdown).toContain('task=propose');
  expect(markdown).toContain('triage-stream');
  expect(markdown).toContain('T-001 List context');
  expect(markdown).toContain('sheet-dismissal');

  const nativePack = DesignContext.compileDesignContext(repo.root, {
    archetype: 'focus-surface',
    platform: 'native',
    task: 'review',
  });
  expect(nativePack.taste.map((entry) => entry.id)).toEqual(['T-003', 'T-001']);
  expect(nativePack.genome?.platformIdioms.join(' ')).toContain('iOS:');
  expect(nativePack.genome?.platformIdioms.join(' ')).not.toContain('Web:');
});

test('compileDesignContext reports missing context files as explicit gaps', async () => {
  await using repo = await GitRepo.gitRepo({}, { git: false });

  const pack = DesignContext.compileDesignContext(repo.root, { task: 'edit' });
  expect(pack.genome).toBeNull();
  expect(pack.archetype).toBeNull();
  expect(pack.gaps).toEqual([
    'Missing docs/design/genome.md.',
    'Missing docs/design/archetypes.md.',
    'Missing docs/design/taste/ directory.',
    'Missing docs/design/specimens/ directory.',
  ]);
});
