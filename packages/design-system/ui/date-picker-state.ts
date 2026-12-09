import { format } from 'date-fns';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

// The pickers' shared logic: the data range picker keeps its one day itself,
// and both format the day they show.

const DateSchema = Schema.declare((input): input is Date => input instanceof Date);

export const pickerMessage = UiSchema.TaggedEnum({
  Picked: { date: Schema.UndefinedOr(DateSchema) },
});

export const dataRangePickerSpec = {
  name: 'DesignSystemDataRangePicker',
  props: Schema.Struct({ id: Schema.String, today: DateSchema }),
  model: Schema.Struct({ date: Schema.UndefinedOr(DateSchema) }),
  message: pickerMessage,
} as const;

type Update = Component.Update<
  typeof dataRangePickerSpec.model.Type,
  typeof pickerMessage.Type,
  never,
  typeof dataRangePickerSpec.props.Type
>;

export const dataRangePickerState = {
  init: () => ({ date: undefined }),
  update: {
    Picked: ($: Update, { date }: { readonly date: Date | undefined }) => $.evolve({ date }),
  },
};

/** date-fns `format(date, "PPP")` in en-US: "December 4th, 2026". */
export const formatPPP = (date: Date) => format(date, 'PPP');

/** `locale` when the runtime knows the tag, else English, so a bad tag cannot break a render. */
export const knownLocale = (locale: string | undefined) => {
  try {
    return Intl.DateTimeFormat.supportedLocalesOf(locale ?? []).at(0) ?? 'en-US';
  } catch {
    return 'en-US';
  }
};

/** "December 15, 2026" in English; another BCP 47 `locale` words it its own way. */
export const formatLongDate = (date: Date, locale?: string | undefined) =>
  date.toLocaleDateString(knownLocale(locale), { year: 'numeric', month: 'long', day: 'numeric' });
