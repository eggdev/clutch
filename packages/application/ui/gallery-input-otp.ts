import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** A parent that takes digits only: it keeps its value when a change has anything else. */
const digitsOnly = /^\d*$/u;
/** The code the gallery's sign-in sample accepts; any other full code is an error. */
export const otpSampleCode = '424242';

export const otpSampleMessage = UiSchema.TaggedEnum({
  Changed: { value: Schema.String },
  Completed: { value: Schema.String },
  /** The digits-only field's `onChange`: every call, and the value it was given. */
  TriedDigits: { value: Schema.String },
  FilledDigits: {},
  ClearedDigits: {},
  /** The sign-in sample: an edit clears the check, a full code is checked. */
  SignInChanged: { value: Schema.String },
  SignInCompleted: { value: Schema.String },
});
export const otpSampleSpec = {
  name: 'GalleryInputOtp',
  model: Schema.Struct({
    value: Schema.String,
    done: Schema.String,
    digits: Schema.String,
    tries: Schema.Number,
    rejected: Schema.Number,
    signIn: Schema.String,
    signInStatus: Schema.Literals(['idle', 'error', 'success']),
  }),
  message: otpSampleMessage,
} as const;
type Model = typeof otpSampleSpec.model.Type;

export const otpSampleState = {
  init: (): Model => ({
    value: '',
    done: 'none',
    digits: '',
    tries: 0,
    rejected: 0,
    signIn: '',
    signInStatus: 'idle',
  }),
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
      SignInChanged: ({ value }): Model => ({ ...$.model, signIn: value, signInStatus: 'idle' }),
      SignInCompleted: ({ value }): Model => ({
        ...$.model,
        signInStatus: value === otpSampleCode ? 'success' : 'error',
      }),
    }),
};

/** The lines under the fields: shared so both hosts show the same words. */
export const otpSampleLines = (model: Model) => ({
  value: `Value: ${model.value || 'empty'}, completed: ${model.done}`,
  digits: `Digits: ${model.digits || 'empty'}, changes: ${model.tries}, refused: ${model.rejected}`,
});

/** The words of the sign-in sample: shared so both hosts show the same copy. */
export const otpSignInCopy = {
  label: 'Six-digit code',
  hint: `Sent to ada@example.com. Try ${otpSampleCode}.`,
  errorMessage: 'That code is not right. Check the email and try again.',
  successMessage: 'Code accepted.',
  recoveryLabel: 'Recovery code',
  recoveryHint: 'Letters and digits, from the codes you saved.',
};
