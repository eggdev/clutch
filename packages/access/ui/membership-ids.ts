import { Query } from '@effect/ui';
import { membershipRecord } from '@repo/access/contract/access';
import { clientQuery, recordIds } from '@repo/sync/ui/client';
import { Schema } from 'effect';

export class MembershipIds extends Query.StreamService<MembershipIds>()('access/MembershipIds', {
  args: { spaceId: Schema.String },
  success: Schema.Array(Schema.String),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer = this.toLayer(
    clientQuery(({ spaceId }: { spaceId: string }) =>
      recordIds(membershipRecord, undefined, { field: 'spaceId', equals: spaceId }),
    ),
  );
}
