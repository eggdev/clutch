import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const sampleInputMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  NumberChanged: { value: Schema.Number },
  TagsChanged: { tags: Schema.Array(Schema.String) },
  LimitedChanged: { limited: Schema.Array(Schema.String) },
});
export const sampleInputSpec = {
  name: 'GallerySpecialtyInput',
  props: Schema.Literals(['number-input', 'password-input', 'tag-input', 'search-input']),
  model: Schema.Struct({
    query: Schema.String,
    quantity: Schema.Number,
    tags: Schema.Array(Schema.String),
    limited: Schema.Array(Schema.String),
  }),
  message: sampleInputMessage,
} as const;
type Model = typeof sampleInputSpec.model.Type;
export const sampleInputState = {
  init: () => ({ query: '', quantity: 2, tags: ['design', 'ui'], limited: ['one', 'two'] }),
  update: ($: { readonly model: Model }, message: typeof sampleInputMessage.Type): Model =>
    sampleInputMessage.match(message, {
      Typed: ({ value }) => ({ ...$.model, query: value }),
      NumberChanged: ({ value }) => ({ ...$.model, quantity: value }),
      TagsChanged: ({ tags }) => ({ ...$.model, tags }),
      LimitedChanged: ({ limited }) => ({ ...$.model, limited }),
    }),
};
