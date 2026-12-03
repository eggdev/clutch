import { expect, test } from 'bun:test';

import { isAgentPr } from '@tools/github/auto-merge-rules';
import {
  branchNamespaceOf,
  branchPrefixOf,
  configuredBranchPrefix,
  defaultBranchPrefix,
  idBranch,
} from '@tools/github/branch-prefix';

const person = { login: 'eggdev', is_bot: false };

test('pr.branchPrefix wins, then the sanitized project and ticket prefix, then clutch/cl-', () => {
  expect(branchPrefixOf({ pr: { branchPrefix: 'shop-' }, project: 'shop' })).toBe('shop-');
  expect(branchPrefixOf({ project: 'My Shop!', tickets: { prefix: 'SHOP' } })).toBe(
    'my-shop/shop-',
  );
  // With no ticket prefix, the letters of the issue ids stand in.
  expect(branchPrefixOf({ project: 'shop' })).toBe('shop/cl-');
  expect(branchPrefixOf(null)).toBe(defaultBranchPrefix);
  expect(configuredBranchPrefix({ tickets: { prefix: 'SHOP' } })).toBeUndefined();
  // A key of the wrong type counts as missing, as a hand-edited clutch.yaml may have one.
  expect(
    configuredBranchPrefix({ pr: { branchPrefix: 7 }, project: ['x'], tickets: 'SH' }),
  ).toBeUndefined();
  expect(branchPrefixOf({ project: '--Shop  Front--' })).toBe('shop-front/cl-');
  expect(branchPrefixOf({ project: '!!!' })).toBe(defaultBranchPrefix);
});

test('a branch with no id goes in the namespace, and one with an id starts with the prefix', () => {
  expect(branchNamespaceOf({ pr: { branchPrefix: 'shop/shop-' } })).toBe('shop');
  expect(branchNamespaceOf({ pr: { branchPrefix: 'shop-' }, project: 'Shop' })).toBe('shop');
  expect(branchNamespaceOf({ project: 'Shop' })).toBe('shop');
  expect(branchNamespaceOf({})).toBe('clutch');
  expect(branchNamespaceOf({ pr: { branchPrefix: 'team/shop/shop-' } })).toBe('team/shop');
  expect(idBranch('shop/shop-', 'SHOP-1000', 'cart')).toBe('shop/shop-1000-cart');
  expect(idBranch('shop/shop-', 'CL-201b', 'cart')).toBe('shop/shop-201b-cart');
  expect(idBranch('shop-', 'SHOP-1000', 'cart')).toBe('shop-1000-cart');
});

test('each branch that the worktree and dispatch make is an agent PR to auto-merge and babysit', () => {
  const configs = [
    { project: 'shop', tickets: { prefix: 'SHOP' }, pr: { branchPrefix: 'shop/shop-' } },
    { project: 'shop', tickets: { prefix: 'SHOP' }, pr: { branchPrefix: 'shop-' } },
    { project: 'Shop Front', tickets: { prefix: 'SF' } },
    { project: 'shop' },
    {},
  ];
  for (const config of configs) {
    const prefix = branchPrefixOf(config);
    for (const id of ['CL-201', 'CL-1002', 'SHOP-1000']) {
      const headRefName = idBranch(prefix, id, 'cart');
      expect(isAgentPr({ headRefName, author: person }, prefix)).toBe(true);
    }
  }
  const shop = branchPrefixOf({ project: 'shop', tickets: { prefix: 'SHOP' } });
  expect(isAgentPr({ headRefName: 'clutch/cl-1000-x', author: person }, shop)).toBe(false);
});
