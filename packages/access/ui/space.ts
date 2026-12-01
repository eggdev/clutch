import { Query } from '@effect/ui';
import { spaceRecord } from '@repo/access/contract/access';
import { clientQuery, recordValue } from '@repo/sync/ui/client';
import { Schema } from 'effect';

export class Space extends Query.StreamService<Space>()('access/Space', {
  args: { id: Schema.String },
  success: Schema.UndefinedOr(Schema.declare(spaceRecord.is)),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer = this.toLayer(
    clientQuery(({ id }: { id: string }) => recordValue(spaceRecord, id)),
  );
}
