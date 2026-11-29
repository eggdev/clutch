import { Query } from '@effect/ui';
import { spaceRecord } from '@repo/access/contract/access';
import { clientQuery, recordIds } from '@repo/sync/ui/client';
import { Schema } from 'effect';

export class SpaceIds extends Query.StreamService<SpaceIds>()('access/SpaceIds', {
  success: Schema.Array(Schema.String),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer = this.toLayer(
    clientQuery(() => recordIds(spaceRecord, { by: 'name', direction: 'asc' })),
  );
}
