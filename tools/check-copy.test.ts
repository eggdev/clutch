import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { checkCopy, copyStrings, findCopy, loadRules } from '@tools/check-copy';
import { formatFinding } from '@tools/findings';

let root = '';
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'check-copy-'));
});
afterEach(() => rm(root, { recursive: true, force: true }));

const write = async (files: Record<string, string>) => {
  for (const [file, text] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), text);
  }
};

const managed = `paths:
  - features/*/web/**/*.{ts,tsx}
skip:
  - '**/*.test.{ts,tsx}'
  - '**/gallery-*.{ts,tsx}'
rules:
  - phrase: click here
    reason: The words say nothing about where the link goes.
    use_instead: Name the destination.
  - phrase: oops
    reason: It makes light of a failure.
    use_instead: Say what failed.
  - phrase: something went wrong
    whole: true
    reason: It gives no detail.
    use_instead: Say what failed and the next step.
`;

test('strings, templates and JSX text are copy, and comments and imports are not', () => {
  const source = [
    "import { x } from './click-here';",
    '// Click here is a comment.',
    "h.p.children('Saved');",
    ['const t = `$', '{count} notes, click here`;'].join(''),
    'const view = <p>Oops, again</p>;',
  ].join('\n');
  expect(copyStrings('a.tsx', source)).toEqual([
    { text: 'Saved', line: 3 },
    { text: '{} notes, click here', line: 4 },
    { text: 'Oops, again', line: 5 },
  ]);
});

test('a phrase matches whole words in any case, and a word that only contains it does not', async () => {
  await write({ 'tools/copy-rules.yaml': managed });
  const { rules } = await loadRules(root);
  const source = "a('CLICK  HERE for more');\nb('Aurora Scoops');\nc('oops');\n";
  expect(findCopy('a.ts', source, rules).map(formatFinding)).toEqual([
    'a.ts:1: says "click here". The words say nothing about where the link goes. Use instead: Name the destination.',
    'a.ts:3: says "oops". It makes light of a failure. Use instead: Say what failed.',
  ]);
});

test('a whole rule fails a bare string, and passes one that gives the detail', async () => {
  await write({ 'tools/copy-rules.yaml': managed });
  const { rules } = await loadRules(root);
  const source = [
    "a('Something went wrong.');",
    "b('Something went wrong: the note did not save.');",
    ['c(`Something went wrong: $', '{reason}`);'].join(''),
  ].join('\n');
  const findings = findCopy('a.ts', source, rules);
  expect(findings.map((finding) => [finding.id, finding.line])).toEqual([
    ['check-copy/bare-phrase', 1],
  ]);
});

test('the project file adds phrases, internal words and paths to the managed rules', async () => {
  await write({
    'tools/copy-rules.yaml': managed,
    '.clutch/copy-rules.yaml': `paths:
  - apps/web/src/**/*.ts
rules:
  - phrase: object pool
    reason: It is an internal name.
    use_instead: Name what the person sees.
`,
    'features/notes/web/empty.ts': "Empty(h, { title: 'Oops' });\n",
    'features/notes/web/empty.test.ts': "expect('Oops').toBe('Oops');\n",
    'features/notes/web/gallery-demo.ts': "demo('click here');\n",
    'features/notes/model/home.ts': "const intro = 'click here';\n",
    'apps/web/src/app.ts': "h.p.children('Synced from the object pool');\n",
  });
  const findings = await checkCopy(root);
  expect(findings.map((finding) => `${finding.file}:${finding.line} ${finding.problem}`)).toEqual([
    'apps/web/src/app.ts:1 says "object pool". It is an internal name.',
    'features/notes/web/empty.ts:1 says "oops". It makes light of a failure.',
  ]);
});

test('a rule with a missing field fails with the file and the field', async () => {
  await write({
    'tools/copy-rules.yaml': 'rules:\n  - phrase: click here\n    reason: Vague.\n',
  });
  await expect(loadRules(root)).rejects.toThrow(
    'tools/copy-rules.yaml: rule 1 needs `use_instead` as text.',
  );
});

test("the managed rules reject each filler word of the UX thesis's voice rules", async () => {
  const repo = path.resolve(import.meta.dir, '..');
  const { rules } = await loadRules(repo);
  const phrases = rules.map((rule) => rule.phrase);
  for (const filler of [
    'create one to get started',
    'simply',
    'easily',
    'oops',
    'you can change this later',
  ]) {
    expect(phrases).toContain(filler);
  }
  const source = "h.p.children('Simply paste the link');\nh.p.children('Easily share a note');\n";
  expect(findCopy('a.ts', source, rules).map((finding) => finding.line)).toEqual([1, 2]);
});
