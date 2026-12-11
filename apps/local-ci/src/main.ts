#!/usr/bin/env bun
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { addRepository } from '@/add';
import { runCacheCli } from '@/cache-server';
import { loadConfig, paths } from '@/config';
import { readToken } from '@/github';
import { createPoller } from '@/poller';
import { writeTestRequest } from '@/requests';
import { runRunnersCli } from '@/runners';
import { prune, sweep } from '@/sandbox';
import { defaultReviews } from '@/slots';

async function serve() {
  const config = loadConfig();
  const { poll, initializeSlots } = createPoller();
  const reviews = config.max_reviews ?? defaultReviews;
  initializeSlots(config.max_jobs, reviews);
  await sweep();
  console.log(
    `local-ci watches ${Object.keys(config.repos).join(', ')} with ${config.max_jobs} job slots and ${reviews} review slots.`,
  );
  for (;;) {
    try {
      await poll(config, readToken());
      await prune(config.log_days);
    } catch (error) {
      console.log(`The poll failed: ${String(error)}`);
    }
    await Bun.sleep(config.poll_seconds * 1000);
  }
}

const [command, key, ...rest] = process.argv.slice(2);
const job = rest[0];
if (import.meta.main && command === 'serve') {
  await serve();
} else if (import.meta.main && command === 'cache') {
  await runCacheCli(process.argv.slice(3));
} else if (import.meta.main && command === 'runners') {
  await runRunnersCli(process.argv.slice(3));
} else if (import.meta.main && command === 'add' && key) {
  console.log(addRepository(key));
  console.log('Reload configuration: systemctl --user restart local-ci');
} else if (import.meta.main && command === 'rerun' && key) {
  const reruns = path.join(paths.state, 'rerun');
  await mkdir(reruns, { recursive: true });
  await writeFile(path.join(reruns, `${Date.now()}`), [key, job].filter(Boolean).join(' '));
  console.log(`The service runs ${job ?? 'each check'} of ${key} again at its next poll.`);
} else if (import.meta.main && command === 'test' && key && rest[0]) {
  const [sha = '', ...jobs] = rest;
  try {
    const id = await writeTestRequest(paths.state, key, sha, jobs);
    console.log(
      `The service tests ${jobs.length > 0 ? jobs.join(', ') : 'each main check'} of ${key} at ${id} at its next poll.`,
    );
  } catch (error) {
    console.log(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
} else if (import.meta.main) {
  console.log(
    'Usage: local-ci add <owner>/<repo> | local-ci serve | local-ci rerun <owner>/<repo>#<number|main> [job] | local-ci test <owner>/<repo> <sha> [job...]',
  );
  process.exitCode = 1;
}
