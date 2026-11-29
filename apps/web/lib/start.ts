import { clientOf } from '@repo/sync/contract/define';
import {
  connectAfterPaint,
  endSession,
  followLostDatabase,
  loadPool,
} from '@repo/sync/runtime/boot';
import { openLocalDatabase } from '@repo/sync/runtime/local-database';
import { createReportLog } from '@repo/sync/ui/report-log';

import { packages } from '@/lib/packages';
import { afterSessionEnded, syncUrl } from '@/lib/server';
import { registerServiceWorker } from '@/lib/service-worker';

function engineNotStarted() {
  // The connection is created before the session callback can run.
}
function restart() {
  location.reload();
}

export async function startClient() {
  const { contracts, commands } = clientOf(packages);
  const reports = createReportLog();
  const database = await openLocalDatabase('app');
  const pool = await loadPool(database, commands, contracts, undefined, (line) => {
    console.error(line);
    reports.append(line);
  });
  let ended = false;
  let disconnect = engineNotStarted;
  const unfollow = followLostDatabase(
    database,
    pool,
    () => {
      ended = true;
      disconnect();
    },
    () => afterSessionEnded(restart),
  );
  const end = async () => {
    if (ended) {
      return;
    }
    ended = true;
    unfollow();
    await endSession(database, pool, disconnect);
    afterSessionEnded(restart);
  };
  disconnect = connectAfterPaint(pool, {
    url: syncUrl(),
    contracts,
    onSessionEnded: () => {
      void end();
    },
  });
  registerServiceWorker();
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
