import { expect, test } from 'bun:test';

import { fake } from '@tools/github/fake-run';
import { mainChecks, requiredChecks } from '@tools/github/main-checks';

test('the required checks are the rules of the branch, and agent review is not added', async () => {
  const bare = fake([['gh api repos/acme/shop/rules/branches/main', { out: '["validate"]' }]]);
  expect(await requiredChecks(bare.run, 'acme/shop', 'main')).toEqual(['validate']);
});

test('the checks of main are the required checks and the checks that run after the merge, once each', async () => {
  const bare = fake([['gh api repos/acme/shop/rules/branches/main', { out: '["validate"]' }]]);
  expect(
    await mainChecks(bare.run, 'acme/shop', 'main', ['validate', 'journeys', 'secrets']),
  ).toEqual(['validate', 'journeys', 'secrets']);
  expect(await mainChecks(bare.run, 'acme/shop', 'main', [])).toEqual(['validate']);
});
