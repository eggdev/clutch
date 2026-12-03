import { spaceRecord } from '@repo/access/contract/access';
import { clientQuery, recordIds } from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class SpaceIds extends Query.StreamService<SpaceIds>()('access/SpaceIds', {
  success: Schema.Array(Schema.String),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<SpaceIds, never, ClientSync> = this.toLayer(
    clientQuery(() => recordIds(spaceRecord, { by: 'name', direction: 'asc' })),
  );
}
