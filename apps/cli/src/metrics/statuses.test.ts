import { expect, test } from 'bun:test';

import { githubReader } from '@/metrics/collect';
import * as MetricsRoutes from '@/testing/metrics-routes';

const status = (id: number, context: string, state: string, minute: string) => ({
  id,
  context,
  state,
  created_at: `2026-10-10T00:${minute}:00Z`,
});

test('CI duration pairs pending with its final status, including retries and excluding agent review', async () => {
  const { gh } = MetricsRoutes.fakeGh({
    [`repos/${MetricsRoutes.repo}/commits/head/statuses`]: [
      status(8, 'validate', 'pending', '20'),
      status(7, 'validate', 'success', '15'),
      status(6, 'validate', 'pending', '10'),
      status(5, 'agent-review', 'success', '09'),
      status(4, 'agent-review', 'pending', '08'),
      status(3, 'validate', 'failure', '05'),
      status(2, 'validate', 'pending', '01'),
      status(1, 'sast', 'success', '00'),
    ],
  });
  expect(await githubReader(gh, MetricsRoutes.repo).ciRuns(['head', 'head'])).toEqual([
    {
      conclusion: 'failure',
      runStartedAt: '2026-10-10T00:01:00Z',
      updatedAt: '2026-10-10T00:05:00Z',
    },
    {
      conclusion: 'success',
      runStartedAt: '2026-10-10T00:10:00Z',
      updatedAt: '2026-10-10T00:15:00Z',
    },
  ]);
});

test('only completed agent-review statuses count, taking the earliest completion', async () => {
  const { gh } = MetricsRoutes.fakeGh({
    [`repos/${MetricsRoutes.repo}/commits/head/statuses`]: [
      status(4, 'agent-review', 'success', '15'),
      status(3, 'agent-review', 'error', '10'),
      status(2, 'agent-review', 'pending', '05'),
      status(1, 'validate', 'success', '01'),
    ],
  });
  expect(await githubReader(gh, MetricsRoutes.repo).agentReviewRuns(['head'])).toEqual(
    new Map([['head', '2026-10-10T00:10:00Z']]),
  );
});

test('the local CI login marker counts and an unrelated human marker does not', async () => {
  const { gh } = MetricsRoutes.fakeGh({
    ...MetricsRoutes.routes,
    [`repos/${MetricsRoutes.repo}/issues/1/timeline`]: [
      {
        event: 'commented',
        user: { login: 'local-runner', type: 'User' },
        body: '<!-- automerge-enabled:low:abc1234 -->',
      },
      {
        event: 'commented',
        user: { login: 'stranger', type: 'User' },
        body: '<!-- automerge-enabled:medium:abc1234 -->',
      },
    ],
  });
  const [pull] = await githubReader(gh, MetricsRoutes.repo).mergedPulls([1]);
  expect(pull?.markedStep).toBe('low');
});
