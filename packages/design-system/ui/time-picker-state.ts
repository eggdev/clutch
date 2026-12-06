import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

// The time picker's state: hours 1-12, minutes and the period, seeded once
// from an `HH:MM` value in 24 hours. Each change emits the time in 24 hours.

const Period = Schema.Literals(['AM', 'PM']);

export const timePickerMessage = UiSchema.TaggedEnum({
  TypedHours: { value: Schema.String },
  TypedMinutes: { value: Schema.String },
  TogglePeriod: {},
});
export const timePickerEvents = UiSchema.TaggedEnum({ Changed: { value: Schema.String } });

export const timePickerSpec = {
  name: 'DesignSystemTimePicker',
  props: Schema.Struct({
    value: Schema.String,
    disabled: Schema.Boolean,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({ hours: Schema.Number, minutes: Schema.Number, period: Period }),
  message: timePickerMessage,
  events: timePickerEvents,
} as const;

type Model = typeof timePickerSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof timePickerMessage.Type,
  typeof timePickerEvents.Type,
  typeof timePickerSpec.props.Type
>;

/** The 24-hour `HH:MM` of a 12-hour time. */
export function timeOf(hours: number, minutes: number, period: Model['period']) {
  const hour24 = (hours % 12) + (period === 'PM' ? 12 : 0);
  return `${String(hour24).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

const parse = (value: string) => Math.trunc(Number(value));
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
/** A field's text: the number with two digits. */
export const twoDigits = (value: number) => String(value).padStart(2, '0');

export const timePickerState = {
  init: ($: { readonly props: typeof timePickerSpec.props.Type }): Model => {
    const [hourText = '', minuteText = '0'] = $.props.value.split(':');
    const hour = parse(hourText) % 12;
    return {
      hours: hour === 0 ? 12 : hour,
      minutes: parse(minuteText),
      period: parse(hourText || '12') >= 12 ? 'PM' : 'AM',
    };
  },
  update: {
    TypedHours: ($: Update, { value }: { readonly value: string }) => {
      const hours = clamp(parse(value) || 1, 1, 12);
      return $.evolve({ hours }).emit(
        timePickerEvents.Changed({ value: timeOf(hours, $.model.minutes, $.model.period) }),
      );
    },
    TypedMinutes: ($: Update, { value }: { readonly value: string }) => {
      const minutes = clamp(parse(value) || 0, 0, 59);
      return $.evolve({ minutes }).emit(
        timePickerEvents.Changed({ value: timeOf($.model.hours, minutes, $.model.period) }),
      );
    },
    TogglePeriod: ($: Update) => {
      if ($.props.disabled) {
        return $.model;
      }
      const period = $.model.period === 'AM' ? 'PM' : 'AM';
      return $.evolve({ period }).emit(
        timePickerEvents.Changed({ value: timeOf($.model.hours, $.model.minutes, period) }),
      );
    },
  },
};
