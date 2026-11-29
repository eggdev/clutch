import { Query } from '@effect/ui';
import { membershipRecord } from '@repo/access/contract/access';
import { ClientSync, recordIds } from '@repo/sync/ui/client';
import { Effect, Schema, Stream } from 'effect';

export class MembershipIds extends Query.StreamService<MembershipIds>()('access/MembershipIds', {
  args: { spaceId: Schema.String },
  success: Schema.Array(Schema.String),
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer = this.toLayer(
    ClientSync.pipe(
      Effect.map(
        (pool) =>
          ({ spaceId }) =>
            Stream.provideService(
              recordIds(membershipRecord, undefined, { field: 'spaceId', equals: spaceId }),
              ClientSync,
              pool,
            ),
      ),
    ),
  );
}
