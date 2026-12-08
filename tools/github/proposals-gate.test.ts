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

/** A record with `status` and `adopted`, as check-proposals parses it. */
function recordOf(status: string, adopted = ''): Proposal | string {
  return parseProposal(
    file,
    `---\ntitle: Notes\nstatus: ${status}\ndate: 2026-12-01\ndirections: [today, a, b, c]\nadopted: '${adopted}'\n---\n# Notes\n`,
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

test('a routine reason or a record that adopted the named direction passes', () => {
  expect(proposalsDecision('enforce', { ...pr, body: intent('routine: a copy fix') })).toEqual({});
  expect(
    proposalsDecision('enforce', { ...pr, body: design, record: recordOf('adopted', 'b') }),
  ).toEqual({});
  expect(
    proposalsDecision('enforce', { ...pr, body: design, record: recordOf('current', 'b') }),
  ).toEqual({});
});

test('the proposal PR itself passes: it changes a record that is still proposed', () => {
  const body = intent(`Proposal: ${file}`);
  const record = recordOf('proposed');
  expect(proposalsDecision('enforce', { ...pr, body, record, changesRecord: true })).toEqual({});
  expect(proposalsDecision('enforce', { ...pr, body, record }).refuse).toContain(
    `it names ${file} with no adopted direction.`,
  );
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

/** Why the gate refuses the design line of `design` with `record`. */
const decide = (record?: Proposal | string) =>
  proposalsDecision('enforce', { ...pr, body: design, ...(record ? { record } : {}) }).refuse;

test('a record that is missing, unparsed, not adopted or adopted another letter is refused', () => {
  expect(decide()).toContain(
    `it names ${file}, which does not exist on the default branch or at its head.`,
  );
  expect(decide(`${file}: start the record with YAML frontmatter.`)).toContain(
    'the record does not parse',
  );
  expect(decide(recordOf('proposed'))).toContain(`it builds ${file}, whose status is proposed.`);
  expect(decide(recordOf('historical'))).toContain('whose status is historical');
  expect(decide(recordOf('adopted', 'a'))).toContain(
    `it builds direction B of ${file}, and the owner adopted A.`,
  );
});
