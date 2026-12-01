import { Component, UiSchema } from '@effect/ui';
import { Record, Schema } from 'effect';

const Draft = Schema.Struct({ draft: Schema.String, saved: Schema.String });
export const DraftMessage = UiSchema.TaggedEnum({
  KeptDraft: { id: Schema.String, draft: Schema.String, saved: Schema.String },
});

/** Only unsaved edits outlive virtualized rows; leaving the screen releases them. */
export const NoteDrafts = Component.define({
  name: 'NoteDrafts',
  model: Schema.Record(Schema.String, Draft),
  message: DraftMessage,
  shares: {
    value: ({ model }) => model,
    receives: ['KeptDraft'],
    schema: Schema.Record(Schema.String, Draft),
  },
}).make({
  init: () => ({}),
  update: {
    KeptDraft: ($, { id, draft, saved }) =>
      $.set(draft === saved ? Record.remove($.model, id) : { ...$.model, [id]: { draft, saved } }),
  },
});
