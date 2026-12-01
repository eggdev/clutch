import { expect, test } from 'bun:test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import {
  checkKickoffSlots,
  deferSlots,
  deferredTo,
  slotProblems,
} from '@tools/check-kickoff-slots';
import { inRepo } from '@tools/testing/in-repo';

const issue = (status: string) => `---\nid: CL-012\nstatus: ${status}\n---\n# CL-012\n`;

const docs = {
  'docs/contributing/operations/rollback.md':
    '# Rollback\n\n<!-- kickoff: The rollback commands. -->\n\n<!-- kickoff: The rollback order. -->\n',
  'docs/users/intro.md': '# Intro\n\n<!-- kickoff: Who it is for. -->\n',
};

test('a slot names its tracker id only in the deferred form', () => {
  expect(deferredTo('deferred to CL-012: The rollback commands.')).toBe('CL-012');
  expect(deferredTo('deferred to SHOP-1000: The rollback commands.')).toBe('SHOP-1000');
  expect(deferredTo('deferred to #12: The rollback commands.')).toBe('#12');
  expect(deferredTo('deferred to later: The rollback commands.')).toBeNull();
  expect(deferredTo('The rollback commands, see CL-012.')).toBeNull();
});

test('defer rewrites the open slots of the named files, and a second run changes nothing', async () => {
  await inRepo(docs, async (root) => {
    const first = await deferSlots(root, 'CL-012', ['docs/contributing/operations/rollback.md']);
    expect(first.map((s) => s.line)).toEqual([3, 5]);
    expect(
      await readFile(path.join(root, 'docs/contributing/operations/rollback.md'), 'utf-8'),
    ).toBe(
      '# Rollback\n\n<!-- kickoff: deferred to CL-012: The rollback commands. -->\n\n<!-- kickoff: deferred to CL-012: The rollback order. -->\n',
    );
    expect(await deferSlots(root, 'CL-012', ['docs/contributing/operations/rollback.md'])).toEqual(
      [],
    );
    expect(await readFile(path.join(root, 'docs/users/intro.md'), 'utf-8')).toBe(
      docs['docs/users/intro.md'],
    );
    await expect(deferSlots(root, 'later')).rejects.toThrow('tracker id');
  });
});

test('after kickoff an open slot fails, and a deferred one passes while its issue is open', async () => {
  await inRepo({ ...docs, '.clutch/issues/CL-012.md': issue('todo') }, async (root) => {
    await deferSlots(root, 'CL-012', ['docs/contributing/operations/rollback.md']);
    const { pending, slots } = await checkKickoffSlots(root);
    expect(pending).toBe(false);
    expect(slotProblems(root, slots)).toEqual(['docs/users/intro.md:3: Who it is for.']);
    await deferSlots(root, 'SHOP-1000');
    const after = await checkKickoffSlots(root);
    expect(slotProblems(root, after.slots)).toEqual([]);
  });
});

test('a slot deferred to a done or missing issue fails', async () => {
  const deferredDocs = {
    'docs/a.md': '<!-- kickoff: deferred to CL-012: One. -->\n',
    'docs/b.md': '<!-- kickoff: deferred to CL-013: Two. -->\n',
  };
  await inRepo({ ...deferredDocs, '.clutch/issues/CL-012.md': issue('done') }, async (root) => {
    const { slots } = await checkKickoffSlots(root);
    expect(slotProblems(root, slots)).toEqual([
      'docs/a.md:1: deferred to CL-012: One. (CL-012 is done, so fill the slot)',
      'docs/b.md:1: deferred to CL-013: Two. (.clutch/issues/CL-013.md does not exist)',
    ]);
  });
});
