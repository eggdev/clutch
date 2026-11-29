import { clientOf } from '@repo/sync/contract/define';
import {
  connectAfterPaint,
  endSession,
  followLostDatabase,
  loadPool,
} from '@repo/sync/runtime/boot';
import { openLocalDatabase } from '@repo/sync/runtime/local-database.native';
import { createReportLog } from '@repo/sync/ui/report-log';

import { packages } from '@/lib/packages';

function engineNotStarted() {
  // The connection is created before the session callback can run.
}
export async function startClient(restart: () => void, headers: Readonly<Record<string, string>>) {
  const { contracts, commands } = clientOf(packages);
  const database = await openLocalDatabase('app');
  const reports = createReportLog();
  const pool = await loadPool(database, commands, contracts, undefined, (line) => {
    console.error(line);
    reports.append(line);
  });
  const origin = process.env.EXPO_PUBLIC_API_ORIGIN ?? 'http://localhost:4000';
  let ended = false;
  let disconnect = engineNotStarted;
  async function end() {
    if (ended) {
      return;
    }
    ended = true;
    await endSession(database, pool, disconnect);
    restart();
  }
  disconnect = connectAfterPaint(pool, {
    url: `${origin.replace(/^http/u, 'ws').replace(/\/$/u, '')}/sync`,
    contracts,
    headers,
    onSessionEnded: () => {
      void end();
    },
  });
  const unfollow = followLostDatabase(database, pool, disconnect, restart);
  return {
    pool,
    reports,
    dispose: async () => {
      unfollow();
      disconnect();
      await pool.stop();
    },
  };
}
