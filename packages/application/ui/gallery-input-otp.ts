import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** A parent that takes digits only: it keeps its value when a change has anything else. */
const digitsOnly = /^\d*$/u;

export const otpSampleMessage = UiSchema.TaggedEnum({
  Changed: { value: Schema.String },
  Completed: { value: Schema.String },
  /** The digits-only field's `onChange`: every call, and the value it was given. */
  TriedDigits: { value: Schema.String },
  FilledDigits: {},
  ClearedDigits: {},
});
export const otpSampleSpec = {
  name: 'GalleryInputOtp',
  model: Schema.Struct({
    value: Schema.String,
    done: Schema.String,
    digits: Schema.String,
    tries: Schema.Number,
    rejected: Schema.Number,
  }),
  message: otpSampleMessage,
} as const;
type Model = typeof otpSampleSpec.model.Type;

export const otpSampleState = {
  init: (): Model => ({ value: '', done: 'none', digits: '', tries: 0, rejected: 0 }),
  update: ($: { readonly model: Model }, message: typeof otpSampleMessage.Type): Model =>
    otpSampleMessage.match(message, {
      Changed: ({ value }) => ({ ...$.model, value }),
      Completed: ({ value }) => ({ ...$.model, done: value }),
      TriedDigits: ({ value }) =>
        digitsOnly.test(value)
          ? { ...$.model, digits: value, tries: $.model.tries + 1 }
          : { ...$.model, tries: $.model.tries + 1, rejected: $.model.rejected + 1 },
      FilledDigits: () => ({ ...$.model, digits: '424242' }),
      ClearedDigits: () => ({ ...$.model, digits: '' }),
    }),
};

/** The lines under the fields: shared so both hosts show the same words. */
export const otpSampleLines = (model: Model) => ({
  value: `Value: ${model.value || 'empty'}, completed: ${model.done}`,
  digits: `Digits: ${model.digits || 'empty'}, changes: ${model.tries}, refused: ${model.rejected}`,
});
