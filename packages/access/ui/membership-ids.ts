import { membershipRecord } from '@repo/access/contract/access';
import { clientQuery, recordIds } from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export class MembershipIds extends Query.StreamService<MembershipIds>()('access/MembershipIds', {
  args: { spaceId: Schema.String },
  success: Schema.Array(Schema.String),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<MembershipIds, never, ClientSync> = this.toLayer(
    clientQuery(({ spaceId }: { spaceId: string }) =>
      recordIds(membershipRecord, undefined, { field: 'spaceId', equals: spaceId }),
    ),
  );
}
