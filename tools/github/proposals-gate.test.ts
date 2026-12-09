import { expect, test } from 'bun:test';

import { parseProposal } from '@tools/check-proposals';
import type { Proposal } from '@tools/check-proposals';
import {
  defaultProposals,
  proposalsConfig,
  proposalsDecision,
  readDirection,
} from '@tools/github/proposals-gate';

const file = 'docs/design/proposals/notes-list.md';

/** A record with `status`, `adopted` and its prototype, as check-proposals parses it. */
function recordOf(status: string, adopted = ''): Proposal | string {
  return parseProposal(
    file,
    `---\ntitle: Notes\nstatus: ${status}\ndate: 2026-12-01\nprototype: apps/web/src/proposals/notes-list.ts\ndirections: [today, a, b, c]\nadopted: '${adopted}'\n---\n# Notes\n`,
  );
}

const visible = ['features/notes/web/notes-screen.ts'];
const pr = { number: '17', visible };
const intent = (line: string) => `## Intent\n\nA change.\n${line}\n\n## Risk\n\nLow.`;
const design = intent(`Design: ${file} (adopted B)`);

test('the template gate is enforce, and clutch.yaml can set it', () => {
  expect(proposalsConfig('')).toEqual(defaultProposals);
  expect(proposalsConfig('project: shop\n')).toEqual({ gate: 'enforce' });
  expect(proposalsConfig('proposals:\n  gate: observe\n')).toEqual({ gate: 'observe' });
  expect(() => proposalsConfig('proposals:\n  gate: strict\n')).toThrow(
    'proposals.gate in clutch.yaml is "strict". Use off, observe, enforce.',
  );
});

test('the Intent section names a record with its adopted letter, or a routine reason', () => {
  expect(readDirection(design)).toEqual({ proposal: { file, letter: 'b' } });
  expect(readDirection(intent(`- Proposal: ${file}`))).toEqual({ proposal: { file } });
  expect(readDirection(intent('routine: copy fix inside the adopted settings spec'))).toEqual({
    routine: 'copy fix inside the adopted settings spec',
  });
  expect(readDirection(intent('- Routine: a token value'))).toEqual({ routine: 'a token value' });
  // The line with a letter wins over a line that only names the record.
  expect(readDirection(intent(`Proposal: ${file}\nDesign: ${file} (adopted c)`)).proposal).toEqual({
    file,
    letter: 'c',
  });
  // A placeholder, a comment, a line outside the section and "adopted" before the record name nothing.
  expect(readDirection(intent('routine: <reason>'))).toEqual({});
  expect(readDirection(intent('<!-- routine: a fix -->'))).toEqual({});
  expect(readDirection(`## Risk\n\nroutine: a fix\nDesign: ${file} (adopted B)`)).toEqual({});
  expect(readDirection(intent(`adopted B in docs/design/proposals/<slug>.md`))).toEqual({});
  expect(readDirection(intent(`adopted B: ${file}`))).toEqual({ proposal: { file } });
});

test('a change with no visible file, no visible effect or the gate off passes', () => {
  expect(proposalsDecision('enforce', { ...pr, visible: [], body: '' })).toEqual({});
  expect(proposalsDecision('enforce', { ...pr, body: '', noVisibleEffect: true })).toEqual({});
  expect(proposalsDecision('off', { ...pr, body: '' })).toEqual({});
});

test('a routine reason, or a build of the direction that the base adopted, passes', () => {
  expect(proposalsDecision('enforce', { ...pr, body: intent('routine: a copy fix') })).toEqual({});
  const adopted = recordOf('adopted', 'b');
  expect(
    proposalsDecision('enforce', { ...pr, body: design, base: adopted, head: adopted }),
  ).toEqual({});
  // The last build marks the record current in the same PR.
  const current = recordOf('current', 'b');
  expect(
    proposalsDecision('enforce', {
      ...pr,
      body: design,
      base: adopted,
      head: current,
      changesRecord: true,
    }),
  ).toEqual({});
});

/** Why the gate refuses a build of B in a PR that changes the record, from `base` to `head`. */
const buildRefusal = (base?: Proposal | string, head?: Proposal | string) =>
  proposalsDecision('enforce', {
    ...pr,
    body: design,
    changesRecord: true,
    ...(base ? { base } : {}),
    ...(head ? { head } : {}),
  }).refuse;

test('a build never adopts its own direction: the base must name it, and the head must keep it', () => {
  expect(buildRefusal(recordOf('proposed'), recordOf('adopted', 'b'))).toContain(
    `it builds ${file}, whose status is proposed on the base branch. Build only a direction that the owner adopted: record the owner's choice in its own proposal PR first`,
  );
  expect(buildRefusal(undefined, recordOf('adopted', 'b'))).toContain(
    `it names ${file}, which does not exist on the base branch.`,
  );
  expect(buildRefusal(recordOf('adopted', 'b'), recordOf('adopted', 'c'))).toContain(
    'and changes the adopted direction in the same PR. Change the adoption in its own proposal PR.',
  );
  expect(buildRefusal(recordOf('adopted', 'b'))).toContain(
    `it names ${file}, which does not exist at the head.`,
  );
});

test('a proposal PR passes: it changes its record, which stays proposed or becomes adopted, and only its prototype folder', () => {
  const body = intent(`Proposal: ${file}`);
  const prototype = [
    'apps/web/src/proposals/notes-list.ts',
    'apps/web/src/proposals/notes-list-a.ts',
  ];
  for (const head of [recordOf('proposed'), recordOf('adopted', 'b')]) {
    expect(
      proposalsDecision('enforce', { ...pr, visible: prototype, body, head, changesRecord: true }),
    ).toEqual({});
  }
  expect(
    proposalsDecision('enforce', {
      ...pr,
      visible: [...prototype, 'features/notes/web/notes-screen.ts'],
      body,
      head: recordOf('proposed'),
      changesRecord: true,
    }).refuse,
  ).toContain(
    'as a proposal, and changes visible files outside its prototype folder apps/web/src/proposals/: features/notes/web/notes-screen.ts. Build product screens in a PR that names the adopted direction, or give a routine reason.',
  );
  expect(
    proposalsDecision('enforce', { ...pr, visible: prototype, body, head: recordOf('proposed') })
      .refuse,
  ).toContain(`it names ${file} with no adopted direction.`);
  expect(
    proposalsDecision('enforce', {
      ...pr,
      visible: prototype,
      body,
      head: recordOf('current', 'b'),
      changesRecord: true,
    }).refuse,
  ).toContain(
    'and the record is current at the head. A proposal PR leaves it proposed or adopted.',
  );
  expect(
    proposalsDecision('enforce', { ...pr, visible: prototype, body, changesRecord: true }).refuse,
  ).toContain(`it names ${file}, which it deletes.`);
  // A prototype outside a proposals/ folder frees no files: at the root, or among a feature's screens.
  for (const elsewhere of ['notes-list.ts', 'features/notes/web/notes-list.ts']) {
    const head = parseProposal(
      file,
      `---\ntitle: Notes\nstatus: proposed\ndate: 2026-12-01\nprototype: ${elsewhere}\ndirections: [today, a, b]\n---\n`,
    );
    expect(
      proposalsDecision('enforce', {
        ...pr,
        visible: ['features/notes/web/notes-list.ts'],
        body,
        head,
        changesRecord: true,
      }).refuse,
    ).toContain(`its prototype ${elsewhere} sits in no proposals/ folder.`);
  }
});
test('a PR with no direction is refused under enforce with the fix, and noticed under observe', () => {
  const refused = proposalsDecision('enforce', { ...pr, body: intent('') });
  expect(refused.refuse).toBe(
    '#17 changes files that a user can see (features/notes/web/notes-screen.ts), and its ## Intent section names no direction. Name the adopted proposal it builds, such as `Design: docs/design/proposals/<slug>.md (adopted B)`, or write `routine: <reason>` for a routine change, such as a copy fix inside an adopted spec. See .agents/skills/design-proposal/SKILL.md.',
  );
  const observed = proposalsDecision('observe', { ...pr, body: '' });
  expect(observed.refuse).toBeUndefined();
  expect(observed.notice).toStartWith('The proposals gate would block this merge: #17 changes');
  expect(observed.notice).toEndWith('The gate is in observe mode, so the merge goes on.');
  const many = proposalsDecision('enforce', { ...pr, body: '', visible: ['a', 'b', 'c', 'd'] });
  expect(many.refuse).toContain('(a, b, c, …)');
});

/** Why the gate refuses the design line of `design` when the base and the head hold `record`. */
const decide = (record?: Proposal | string) =>
  proposalsDecision('enforce', {
    ...pr,
    body: design,
    ...(record ? { base: record, head: record } : {}),
  }).refuse;

test('a record that is missing, unparsed, not adopted or adopted another letter is refused', () => {
  expect(decide()).toContain(`it names ${file}, which does not exist on the base branch.`);
  expect(decide(`${file}: start the record with YAML frontmatter.`)).toContain(
    'the record does not parse on the base branch',
  );
  expect(decide(recordOf('proposed'))).toContain(
    `it builds ${file}, whose status is proposed on the base branch.`,
  );
  expect(decide(recordOf('historical'))).toContain('whose status is historical');
  expect(decide(recordOf('adopted', 'a'))).toContain(
    `it builds direction B of ${file}, and the owner adopted A.`,
  );
});
