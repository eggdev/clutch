import * as Gate from '@features/notes/gate';
import * as Access from '@repo/access/contract/access';
import { SpaceIds } from '@repo/access/ui/space-ids';
import type { Update } from '@repo/application/ui/update';
import * as Client from '@repo/sync/ui/client';
import { PendingTransaction } from '@repo/sync/ui/pending-transaction';
import { Effect, Layer, Schema } from 'effect';
import { Command, Component, UiSchema } from 'effect/ui';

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
    Client.ClientSync.pipe(
      Effect.map(
        (pool) => (input) =>
          Effect.sync(() =>
            SpacesMessage.CompletedCreate({ transactionId: pool.run(Access.createSpace, input) }),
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
    ClickedOpen: (
      $: Update<typeof SpacesDef>,
      { spaceId }: typeof SpacesMessage.cases.ClickedOpen.Type,
    ) => $.run(Gate.OpenNotes.make({ spaceId })),
    ClickedNewSpace: ($: Update<typeof SpacesDef>) => $.evolve({ naming: true }),
    UpdatedName: (
      $: Update<typeof SpacesDef>,
      { name }: typeof SpacesMessage.cases.UpdatedName.Type,
    ) => $.evolve({ name }),
    CancelledNaming: ($: Update<typeof SpacesDef>) => $.evolve({ naming: false, name: '' }),
    SubmittedSpace: ($: Update<typeof SpacesDef>) => {
      const name = $.model.name.trim();
      return name ? $.evolve({ naming: false, name: '' }).run(CreateSpace.make({ name })) : $.model;
    },
    CompletedCreate: (
      $: Update<typeof SpacesDef>,
      { transactionId }: typeof SpacesMessage.cases.CompletedCreate.Type,
    ) => $.evolve({ transactionId }),
  },
};
export const spacesLayers = Layer.mergeAll(
  Gate.OpenNotes.layer,
  CreateSpace.layer,
  SpaceIds.layer,
  PendingTransaction.layer,
);
