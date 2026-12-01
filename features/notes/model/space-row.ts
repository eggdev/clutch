import { Command, Component, UiSchema } from '@effect/ui';
import { OpenNotes } from '@features/notes/gate';
import { joinSpace, leaveSpace } from '@repo/access/contract/access';
import { MembershipIds } from '@repo/access/ui/membership-ids';
import { Space } from '@repo/access/ui/space';
import { ClientSync } from '@repo/sync/ui/client';
import { PendingTransaction } from '@repo/sync/ui/pending-transaction';
import { Effect, Layer, Schema } from 'effect';

export const SpaceRowMessage = UiSchema.TaggedEnum({
  ClickedOpen: {},
  ClickedJoin: {},
  ClickedLeave: {},
  CompletedChange: { transactionId: Schema.String },
});
export class ChangeMembership extends Command.Service<ChangeMembership>()(
  'notes/ChangeMembership',
  {
    args: { spaceId: Schema.String, joining: Schema.Boolean },
    success: SpaceRowMessage,
    mode: 'queue',
  },
) {
  static readonly layer = this.toLayer(
    ClientSync.pipe(
      Effect.map(
        (pool) =>
          ({ spaceId, joining }) =>
            Effect.sync(() =>
              SpaceRowMessage.CompletedChange({
                transactionId: pool.run(joining ? joinSpace : leaveSpace, { spaceId }),
              }),
            ),
      ),
    ),
  );
}
export const spaceRowDefinition = {
  name: 'SpaceRow',
  props: Schema.Struct({ id: Schema.String, current: Schema.Boolean }),
  model: Schema.Struct({ transactionId: Schema.NullOr(Schema.String) }),
  message: SpaceRowMessage,
  queries: {
    space: { query: Space, args: ({ props }: { props: { id: string } }) => ({ id: props.id }) },
    membership: {
      query: MembershipIds,
      args: ({ props }: { props: { id: string } }) => ({ spaceId: props.id }),
    },
    pending: {
      query: PendingTransaction,
      args: ({ model }: { model: { transactionId: string | null } }) =>
        model.transactionId === null ? undefined : { transactionId: model.transactionId },
    },
  },
};
const SpaceRowDef = Component.define(spaceRowDefinition);
export const spaceRowLogic = {
  init: SpaceRowDef.init(() => ({ transactionId: null })),
  update: {
    ClickedOpen: SpaceRowDef.update('ClickedOpen', ($) =>
      $.run(OpenNotes.make({ spaceId: $.props.id })),
    ),
    ClickedJoin: SpaceRowDef.update('ClickedJoin', ($) =>
      $.run(ChangeMembership.make({ spaceId: $.props.id, joining: true })),
    ),
    ClickedLeave: SpaceRowDef.update('ClickedLeave', ($) =>
      $.run(ChangeMembership.make({ spaceId: $.props.id, joining: false })),
    ),
    CompletedChange: SpaceRowDef.update('CompletedChange', ($, { transactionId }) =>
      $.evolve({ transactionId }),
    ),
  },
};
export const spaceRowLayers = Layer.mergeAll(
  OpenNotes.layer,
  ChangeMembership.layer,
  Space.layer,
  MembershipIds.layer,
  PendingTransaction.layer,
);
