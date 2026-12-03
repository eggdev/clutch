import { expect, test } from 'bun:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { checkDesignSystem } from '@tools/check-design-system';

const repoRoot = path.resolve(import.meta.dir, '..');

async function makeTempDesignSystem(files: Record<string, string>) {
  const root = await mkdtemp(path.join(tmpdir(), 'check-ds-'));
  await mkdir(path.join(root, 'packages/design-system/ui/web'), { recursive: true });
  await mkdir(path.join(root, 'packages/design-system/ui/native'), { recursive: true });
  for (const [file, content] of Object.entries(files)) {
    const full = path.join(root, 'packages/design-system/ui', file);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, content);
  }
  return root;
}

test('the repository design system passes adapter parity and shared options checks', () => {
  expect(checkDesignSystem(repoRoot)).toEqual([]);
});

test('missing web or native component files and exports fail the parity check', async () => {
  const root = await makeTempDesignSystem({
    'options.ts': 'export type ButtonOptions<M> = { label: string; onPress: M };\n',
    'web/button.ts': [
      "import type { ButtonOptions } from '@repo/design-system/ui/options';",
      'export function Button<M>(_h: unknown, _options: ButtonOptions<M>) { return null; }',
      'export function OnlyWeb(_h: unknown) { return null; }',
    ].join('\n'),
    'native/button.ts': [
      "import type { ButtonOptions } from '@repo/design-system/ui/options';",
      'export function Button<M>(_h: unknown, _options: ButtonOptions<M>) { return null; }',
      'export function OnlyNative(_h: unknown) { return null; }',
    ].join('\n'),
    'web/only-web.ts': 'export function WebCard(_h: unknown) { return null; }\n',
    'native/only-native.ts': 'export function NativeCard(_h: unknown) { return null; }\n',
  });
  try {
    expect(checkDesignSystem(root).map((finding) => finding.id)).toEqual([
      'design-system/missing-native-export',
      'design-system/missing-web-export',
      'design-system/missing-native-file',
      'design-system/missing-web-file',
    ]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('mismatched or unshared option types and parameter arity fail the parity check', async () => {
  const root = await makeTempDesignSystem({
    'options.ts': [
      'export type ButtonOptions<M> = { label: string; onPress: M };',
      'export type BadgeOptions = { label: string };',
    ].join('\n'),
    'web/button.ts': [
      "import type { ButtonOptions } from '@repo/design-system/ui/options';",
      'export function Button<M>(_h: unknown, _options: ButtonOptions<M>) { return null; }',
      'export function Inline(_h: unknown, _options: { label: string }) { return null; }',
      'export function Arity(_h: unknown, _options: ButtonOptions<unknown>, _extra: string) { return null; }',
    ].join('\n'),
    'native/button.ts': [
      "import type { BadgeOptions, ButtonOptions } from '@repo/design-system/ui/options';",
      'export function Button<M>(_h: unknown, _options: BadgeOptions) { return null; }',
      'export function Inline(_h: unknown, _options: { label: string }) { return null; }',
      'export function Arity(_h: unknown, _options: ButtonOptions<unknown>) { return null; }',
    ].join('\n'),
  });
  try {
    expect(checkDesignSystem(root).map((finding) => finding.id)).toEqual([
      'design-system/options-type-mismatch',
      'design-system/unshared-options',
      'design-system/unshared-options',
      'design-system/parameter-mismatch',
    ]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
