import { spaceRecord } from '@repo/access/contract/access';
import { clientQuery, recordValue } from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class Space extends Query.StreamService<Space>()('access/Space', {
  args: { id: Schema.String },
  success: Schema.UndefinedOr(Schema.declare(spaceRecord.is)),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<Space, never, ClientSync> = this.toLayer(
    clientQuery(({ id }: { id: string }) => recordValue(spaceRecord, id)),
  );
}
