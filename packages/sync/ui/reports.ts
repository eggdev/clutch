import { Query } from '@effect/ui';
import { watchSnapshot } from '@repo/sync/ui/client';
import { ReportLog } from '@repo/sync/ui/report-log';
import { Effect, Schema } from 'effect';

export class Reports extends Query.StreamService<Reports>()('sync/Reports', {
  success: Schema.Array(Schema.String),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer = this.toLayer(
    ReportLog.pipe(Effect.map((log) => () => watchSnapshot(log.read, log.subscribe))),
  );
}
