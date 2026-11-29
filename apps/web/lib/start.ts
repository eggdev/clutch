import { clientOf } from '@repo/sync/contract/define';
import { loadPool } from '@repo/sync/runtime/boot';
import { ClientSession } from '@repo/sync/runtime/client-session';
import { openLocalDatabase } from '@repo/sync/runtime/local-database';
import { createReportLog } from '@repo/sync/ui/report-log';

import { packages } from '@/lib/packages';
import { afterSessionEnded, syncUrl } from '@/lib/server';
import { registerServiceWorker } from '@/lib/service-worker';

export async function startClient() {
  const { contracts, commands } = clientOf(packages);
  const reports = createReportLog();
  const database = await openLocalDatabase('app');
  const pool = await loadPool(database, commands, contracts, undefined, (line) => {
    console.error(line);
    reports.append(line);
  });
  const session = new ClientSession(
    database,
    pool,
    {
      url: syncUrl(),
      contracts,
    },
    afterSessionEnded,
  );
  registerServiceWorker();
  return { pool, reports, session, dispose: () => session.dispose() };
}
