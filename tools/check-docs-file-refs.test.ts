import { expect, test } from 'bun:test';

import { checkDesignDocs, inventoryGaps, namedComponents } from '@tools/check-docs-file-refs';
import { inRepo } from '@tools/testing/in-repo';

const components = new Set(['Button', 'Sheet', 'Dialog', 'SidebarItem']);

test('a design doc names a component by call, element, table cell or list', () => {
  expect(
    namedComponents('Render `Toolbar(h, { items })` or `<Chip size="sm" />`.', components),
  ).toEqual(['Toolbar', 'Chip']);
  expect(
    namedComponents('| An action | `Pill`, `variant: x` | [buttons](./buttons.md) |', components),
  ).toEqual(['Pill']);
  expect(namedComponents('Stack `Sheet`, then `Panel`, and `Dialog`.', components)).toEqual([
    'Sheet',
    'Panel',
    'Dialog',
  ]);
});

test('a lone name in prose, a list with no real component and a planned name are not checked', () => {
  expect(
    namedComponents('Render rows through `VirtualList` from `effect/ui/kit`.', components),
  ).toEqual([]);
  expect(namedComponents('Icons: `ChevronsUpDown`, `SquarePen`.', components)).toEqual([]);
  expect(
    namedComponents('Stack `Sheet`, `Dialog`, and `MobileTabBar` (planned) last.', components),
  ).toEqual(['Sheet', 'Dialog']);
  expect(namedComponents('| Phone | `MobileTabBar` _(planned)_ |', components)).toEqual([]);
  expect(
    namedComponents('A cell mid-prose: | the build counts `SpaceNoteCount` |', components),
  ).toEqual([]);
});

const system = {
  'packages/design-system/ui/web/button.ts': 'export const Button = () => null;\n',
  'packages/design-system/ui/web/sheet.ts': 'export function Sheet() {}\n',
  'packages/design-system/ui/web/block-login.ts': 'export const BlockLogin = 1;\n',
  'packages/design-system/ui/native/option-sheet.ts': 'export const OptionSheet = 1;\n',
  'packages/design-system/ui/button-options.ts': 'export type ButtonVariant = string;\n',
};

test('the design docs fail on a component the system does not export', async () => {
  expect(
    await inRepo(
      {
        ...system,
        'DESIGN.md': 'Wrap it in `Sheet`, then `Popup`.\n',
        'docs/design/components.md':
          '| Job | Choice |\n| --- | --- |\n| An action | `Button` |\n| A badge | `Pill` |\n| Options | `ButtonVariant` |\n',
        'docs/design/inventory.md': 'The 1 `block-*` modules.\n\n```text\nbutton sheet\n```\n',
      },
      checkDesignDocs,
    ),
  ).toEqual([
    'DESIGN.md:1: `Popup` is not a component of the design system. Name one it exports, mark the name `(planned)`, or add the component.',
    'docs/design/components.md:4: `Pill` is not a component of the design system. Name one it exports, mark the name `(planned)`, or add the component.',
  ]);
});

test('the inventory lists every module and no other name, and counts the blocks', () => {
  const text = 'Core:\n\n```text\nbutton dialog\n```\n\nThe 2 `block-*` modules.\n';
  expect(inventoryGaps(text, ['button', 'sheet', 'block-login'])).toEqual([
    'docs/design/inventory.md: `sheet` is a module of `packages/design-system/ui/web/` that the inventory leaves out. Add it to the group of its kind.',
    'docs/design/inventory.md:4: `dialog` names no module in `packages/design-system/ui/web/`. Fix the name, or remove it.',
    'docs/design/inventory.md: the folder has 1 `block-*` modules. Say "the 1 `block-*` modules".',
  ]);
  expect(
    inventoryGaps('```text\nbutton sheet\n```\nThe 1 `block-*` modules.\n', [
      'button',
      'sheet',
      'block-login',
    ]),
  ).toEqual([]);
});

test('a project with no design system has no design doc names to check', async () => {
  expect(await inRepo({ 'DESIGN.md': '| Choice | `Pill` |\n' }, checkDesignDocs)).toEqual([]);
});
