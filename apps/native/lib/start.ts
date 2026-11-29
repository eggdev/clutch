import { clientOf } from '@repo/sync/contract/define';
import { loadPool } from '@repo/sync/runtime/boot';
import { ClientSession } from '@repo/sync/runtime/client-session';
import { openLocalDatabase } from '@repo/sync/runtime/local-database.native';
import { deviceStamps } from '@repo/sync/runtime/pool-doors';
import { createReportLog } from '@repo/sync/ui/report-log';
import { randomUUID } from 'expo-crypto';

import { packages } from '@/lib/packages';

export async function startClient(restart: () => void, headers: Readonly<Record<string, string>>) {
  const { contracts, commands } = clientOf(packages);
  const database = await openLocalDatabase('app');
  const reports = createReportLog();
  const pool = await loadPool(
    database,
    commands,
    contracts,
    { newId: randomUUID, now: deviceStamps.now },
    (line) => {
      console.error(line);
      reports.append(line);
    },
  );
  const origin = process.env.EXPO_PUBLIC_API_ORIGIN ?? 'http://localhost:4000';
  const session = new ClientSession(
    database,
    pool,
    {
      url: `${origin.replace(/^http/u, 'ws').replace(/\/$/u, '')}/sync`,
      contracts,
      headers,
    },
    restart,
  );
  return { pool, reports, dispose: () => session.dispose() };
}
