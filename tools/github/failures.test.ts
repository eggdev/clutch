import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { actionsLog, failures } from '@tools/github/failures';
import { fake } from '@tools/github/fake-run';

let root = '';
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'failures-'));
});
afterEach(() => rm(root, { recursive: true, force: true }));

const job = 'https://github.com/acme/shop/actions/runs/11/job/22';

/** The failed steps of a validate job, as `gh run view --log-failed` prints them. */
const failed = [
  'validate\tvalidate\t2026-12-09T10:00:00.1Z ##[group]❌ > nx run clutch:check-changeset',
  'validate\tvalidate\t2026-12-09T10:00:00.2Z Changeset check failed.',
  'validate\tvalidate\t2026-12-09T10:00:00.3Z ##[endgroup]',
  'validate\tvalidate\t2026-12-09T10:00:00.4Z Failed tasks:',
  'validate\tvalidate\t2026-12-09T10:00:00.5Z - clutch:check-changeset',
].join('\n');

test('an Actions log gives the failed step and each failed Nx task with its output', () => {
  expect(actionsLog(failed)).toMatchObject({
    step: 'validate',
    tasks: [{ name: 'clutch:check-changeset', output: 'Changeset check failed.', observed: false }],
  });
});

test('a failed Actions check with no local CI log reads its failed steps from GitHub', async () => {
  const gh = fake([['gh run view --repo acme/shop --job 22 --log-failed', { out: failed }]]);
  const found = await failures([{ name: 'validate', state: 'fail', url: job }], {
    repo: 'acme/shop',
    sha: 'a'.repeat(40),
    root,
    run: gh.run,
  });
  expect(found).toMatchObject([
    { check: 'validate', log: job, step: 'validate', tasks: [{ name: 'clutch:check-changeset' }] },
  ]);
});

test('a GitHub that gives no log, or a local CI check, says where to read it', async () => {
  const gh = fake([['gh run view', { ok: false, err: 'HTTP 404: Not Found' }]]);
  const where = { repo: 'acme/shop', sha: 'a'.repeat(40), root, run: gh.run };
  const [actions, local] = await failures(
    [
      { name: 'validate', state: 'fail', url: job },
      { name: 'agent-review', state: 'fail', url: '' },
    ],
    where,
  );
  expect(actions?.tail).toBe(`GitHub has no failed-step log for ${job}: HTTP 404: Not Found`);
  expect(local?.tail).toContain('No local CI log on this machine');
});
