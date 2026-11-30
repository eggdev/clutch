import type { Replayable } from '@repo/sync/contract/command';
import type { Contract } from '@repo/sync/contract/define';
import type { Stamps } from '@repo/sync/contract/fields';
import { loadPool } from '@repo/sync/runtime/boot';
import { clientSession } from '@repo/sync/runtime/client-session';
import { ClientDatabase } from '@repo/sync/ui/client-database';
import { createReportLog } from '@repo/sync/ui/report-log';
import { Effect } from 'effect';

export type ClientOptions = {
  readonly url: string;
  readonly connectionReady: Effect.Effect<void>;
  readonly stamps?: Stamps;
  readonly headers?: Readonly<Record<string, string>>;
};

/** One scope owns storage-dependent saves, transport, reports and session termination. */
export function acquireClient(
  contracts: ReadonlyArray<Contract>,
  commands: ReadonlyArray<Replayable>,
  options: ClientOptions,
) {
  return Effect.gen(function* () {
    const database = yield* ClientDatabase;
    const reports = createReportLog();
    const pool = yield* loadPool(database, commands, contracts, options.stamps, reports.append);
    const session = yield* clientSession(database, pool, {
      url: options.url,
      connectionReady: options.connectionReady,
      contracts,
      ...(options.headers ? { headers: options.headers } : {}),
    });
    return { pool, reports, session };
  });
}
