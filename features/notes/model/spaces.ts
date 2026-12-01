import { Command, Component, UiSchema } from '@effect/ui';
import { OpenNotes } from '@features/notes/gate';
import { createSpace } from '@repo/access/contract/access';
import { SpaceIds } from '@repo/access/ui/space-ids';
import { ClientSync } from '@repo/sync/ui/client';
import { PendingTransaction } from '@repo/sync/ui/pending-transaction';
import { Effect, Layer, Schema } from 'effect';

export const SpacesMessage = UiSchema.TaggedEnum({
  ClickedOpen: { spaceId: Schema.String },
  ClickedNewSpace: {},
  UpdatedName: { name: Schema.String },
  CancelledNaming: {},
  SubmittedSpace: {},
  CompletedCreate: { transactionId: Schema.String },
});

export class CreateSpace extends Command.Service<CreateSpace>()('notes/CreateSpace', {
  args: { name: Schema.String },
  success: SpacesMessage,
  mode: 'queue',
}) {
  static readonly layer = this.toLayer(
    ClientSync.pipe(
      Effect.map(
        (pool) => (input) =>
          Effect.sync(() =>
            SpacesMessage.CompletedCreate({ transactionId: pool.run(createSpace, input) }),
          ),
      ),
    ),
  );
}

export const spacesDefinition = {
  name: 'SpacesPanel',
  props: Schema.Struct({ spaceId: Schema.String }),
  model: Schema.Struct({
    naming: Schema.Boolean,
    name: Schema.String,
    transactionId: Schema.NullOr(Schema.String),
  }),
  message: SpacesMessage,
  queries: {
    spaces: { query: SpaceIds, args: () => ({}) },
    pending: {
      query: PendingTransaction,
      args: ({ model }: { model: { transactionId: string | null } }) =>
        model.transactionId === null ? undefined : { transactionId: model.transactionId },
    },
  },
};
const SpacesDef = Component.define(spacesDefinition);
export const spacesLogic = {
  init: SpacesDef.init(() => ({ naming: false, name: '', transactionId: null })),
  update: {
    ClickedOpen: SpacesDef.update('ClickedOpen', ($, { spaceId }) =>
      $.run(OpenNotes.make({ spaceId })),
    ),
    ClickedNewSpace: SpacesDef.update('ClickedNewSpace', ($) => $.evolve({ naming: true })),
    UpdatedName: SpacesDef.update('UpdatedName', ($, { name }) => $.evolve({ name })),
    CancelledNaming: SpacesDef.update('CancelledNaming', ($) =>
      $.evolve({ naming: false, name: '' }),
    ),
    SubmittedSpace: SpacesDef.update('SubmittedSpace', ($) => {
      const name = $.model.name.trim();
      return name ? $.evolve({ naming: false, name: '' }).run(CreateSpace.make({ name })) : $.model;
    }),
    CompletedCreate: SpacesDef.update('CompletedCreate', ($, { transactionId }) =>
      $.evolve({ transactionId }),
    ),
  },
};
export const spacesLayers = Layer.mergeAll(
  OpenNotes.layer,
  CreateSpace.layer,
  SpaceIds.layer,
  PendingTransaction.layer,
);
