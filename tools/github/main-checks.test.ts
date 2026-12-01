import { expect, test } from 'bun:test';

import { fake } from '@tools/github/fake-run';
import { requiredChecks } from '@tools/github/main-checks';

test('the required checks are the rules of the branch, and agent review is not added', async () => {
  const bare = fake([['gh api repos/acme/shop/rules/branches/main', { out: '["validate"]' }]]);
  expect(await requiredChecks(bare.run, 'acme/shop', 'main')).toEqual(['validate']);
});
