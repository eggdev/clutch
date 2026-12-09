import { expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { gitOrThrow } from '@/git';
import { commitAll } from '@/testing/git-repo';
import { main, phaseFile, project } from '@/testing/ticket-project';
import { addTicket, editTicket, linkTicket, routeTicket, setPhase } from '@/tickets/change';
import { openStore } from '@/tickets/store';

/**
 * The tests that start the CLI in several processes. On a loaded 4-core
 * runner, such as a GitHub-hosted one during a full validate, one passes bun's
 * 5 s default.
 */
const spawnBudget = 30_000;

/** Start at deployment with the ticket's merged-work cleanup still ahead. */
async function deployment(root: string, worktree: string, branch: string) {
  using store = await openStore(root);
  const { id } = addTicket(store, 'owner', {
    prefix: 'SH',
    title: 'Fix',
    description: 'x',
    kind: null,
    source: 'owner',
    hold: false,
  }).data;
  editTicket(store, 'owner', id, {
    now: 'a',
    expected: 'b',
    location: 'c',
    acceptance: ['d'],
    major: false,
  });
  routeTicket(store, 'owner', id, { phases: ['build', 'deploy'], reason: 'Clear.' });
  for (const phase of ['triage', 'build']) {
    setPhase(store, 'owner', id, { phase, status: 'done', reason: null });
  }
  setPhase(store, 'owner', id, { phase: 'deploy', status: 'in_progress', reason: null });
  linkTicket(store, 'owner', id, { kind: 'worktree', value: worktree });
  linkTicket(store, 'owner', id, { kind: 'branch', value: branch });
  return id;
}

test(
  'deploy done exits 1 while a linked pull request is open, and the worktree goes after the merge',
  async () => {
    const merged = `${process.execPath} ${main} tickets merged "$CLUTCH_TICKET"`;
    const phases = [
      '  - { id: build, thread: work, prompt: Build., check: "true" }',
      `  - { id: deploy, thread: work, prompt: Deploy., check: '${merged}' }`,
      '',
    ].join('\n');
    await using shop = await project(phaseFile('{ threads: 6, device: 2 }', phases));
    // T3 Code makes the worktree of a thread under ~/.t3/worktrees.
    const worktree = path.join(shop.home, '.t3', 'worktrees', 'shop', 'sh-1000');
    const branch = 'shop/sh-1000-fix';
    await gitOrThrow(shop.root, 'worktree', 'add', '--quiet', '-b', branch, worktree, 'main');
    const id = await deployment(shop.root, worktree, branch);

    expect(await shop.tickets(['merged', id])).toMatchObject({
      code: 1,
      json: { message: 'SH-1000 has no pull_request link.' },
    });
    await shop.tickets(['link', id, '--kind', 'pull_request', 'https://github.com/o/r/pull/7']);
    const open = await shop.tickets(['phase', id, 'deploy', 'done'], {}, worktree);
    expect(open.code).toBe(1);
    expect(open.json.message).toContain('https://github.com/o/r/pull/7 is OPEN');

    await writeFile(path.join(worktree, 'fix.txt'), 'fixed\n');
    await commitAll(worktree, 'Fix');
    await gitOrThrow(shop.root, 'merge', '--quiet', '--no-ff', '--no-edit', branch);
    const mergedEnv = { FAKE_GH_STATE: 'MERGED' };
    // The agent ends the phase from inside the worktree, so that dispatch keeps it.
    const done = await shop.tickets(['phase', id, 'deploy', 'done'], mergedEnv, worktree);
    expect(done.code).toBe(0);
    expect(done.json.ticket.phases.map((row) => row.status)).toEqual(['done', 'done', 'done']);
    expect(done.json.dispatch).toMatchObject([{ kind: 'keep' }]);

    await writeFile(path.join(worktree, 'notes.txt'), 'draft\n');
    const dirty = await shop.tickets(['dispatch']);
    expect(dirty.json.dispatch).toMatchObject([
      { kind: 'keep', reason: `${worktree} stays: it has uncommitted changes.` },
    ]);
    await rm(path.join(worktree, 'notes.txt'));
    const removed = await shop.tickets(['dispatch']);
    expect(removed.json.dispatch).toMatchObject([
      { kind: 'remove', reason: `Removed ${worktree}, and deleted ${branch}.` },
    ]);
    expect(existsSync(worktree)).toBe(false);
    expect(await gitOrThrow(shop.root, 'branch', '--list', branch)).toBe('');
    const again = await shop.tickets(['dispatch']);
    expect(again.json.dispatch).toEqual([]);
    const log = await shop.log();
    expect(log.filter((line) => line['kind'] === 'remove')).toHaveLength(1);
  },
  spawnBudget,
);
