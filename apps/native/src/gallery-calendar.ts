import * as Native from '@effect/ui-native/Native';
import { CalendarSelectionSchema } from '@repo/design-system/ui/calendar-state';
import { Calendar } from '@repo/design-system/ui/native/calendar';
import { DataRangePicker } from '@repo/design-system/ui/native/data-range-picker';
import { DatePicker } from '@repo/design-system/ui/native/date-picker';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { TimePicker } from '@repo/design-system/ui/native/time-picker';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

import { CalendarPropsDemo } from '@/src/gallery-calendar-props';
import { asDate, asRange, framed, label, note, today } from '@/src/gallery-calendar-styles';
import { CalendarVariantsDemo } from '@/src/gallery-calendar-variants';

const Message = UiSchema.TaggedEnum({
  PickedDate: { date: CalendarSelectionSchema },
  PickedRange: { range: CalendarSelectionSchema },
  Changed: { value: Schema.String },
});
const CalendarDemo = Native.component({
  name: 'CalendarGallery',
  reads: nativeThemeReads,
  model: Schema.Struct({
    date: CalendarSelectionSchema,
    range: CalendarSelectionSchema,
    last: Schema.String,
  }),
  message: Message,
}).make({
  init: () => ({ date: new Date(2026, 11, 10), range: undefined, last: 'none' }),
  update: {
    PickedDate: ($, { date }) => $.evolve({ date }),
    PickedRange: ($, { range }) => $.evolve({ range }),
    Changed: ($, { value }) => $.evolve({ last: value }),
  },
  view: (h, model) => {
    const { theme } = h.reads;
    const date = asDate(model.date);
    const range = asRange(model.range);
    return h.scroll.style({ flex: 1 }).children(
      h.view.style({ gap: 32, padding: 16 }).children(
        h.view.style({ gap: 12 }).children(
          Calendar(h, {
            key: 'single',
            mode: 'single',
            today,
            selected: date,
            onSelect: (value) => Message.PickedDate({ date: value }),
            disabled: { before: new Date(2026, 11, 3) },
            style: framed(theme),
          }),
          h.text.style(note(theme)).children(`Selected: ${label(date)}`),
        ),
        h.view.style({ gap: 12 }).children(
          h.scroll.prop('horizontal', true).children(
            Calendar(h, {
              key: 'range',
              mode: 'range',
              today,
              numberOfMonths: 2,
              selected: range,
              onSelect: (value) => Message.PickedRange({ range: value }),
              style: framed(theme),
            }),
          ),
          h.text.style(note(theme)).children(`Range: ${label(range?.from)} to ${label(range?.to)}`),
        ),
      ),
    );
  },
});

const PickerDemo = Native.component({
  name: 'DatePickerGallery',
  reads: nativeThemeReads,
  model: Schema.Struct({ date: CalendarSelectionSchema }),
  message: Message,
}).make({
  init: () => ({ date: undefined }),
  update: {
    PickedDate: ($, { date }) => $.evolve({ date }),
    PickedRange: ($) => $.model,
    Changed: ($) => $.model,
  },
  view: (h, model) => {
    const date = asDate(model.date);
    return h.view.style({ width: 280, gap: 16, padding: 16 }).children(
      DatePicker(h, {
        key: 'main',
        today,
        value: date,
        onChange: (value) => Message.PickedDate({ date: value }),
      }),
      DatePicker(h, {
        key: 'preset',
        today,
        value: new Date(2026, 5, 21),
        placeholder: 'Preset',
      }),
      DatePicker(h, { key: 'locked', today, disabled: true, placeholder: 'Locked' }),
      h.text.style(note(h.reads.theme)).children(`Picked: ${date ? date.toDateString() : 'none'}`),
    );
  },
});

const TimeDemo = Native.component({
  name: 'TimePickerGallery',
  reads: nativeThemeReads,
  model: Schema.Struct({ last: Schema.String }),
  message: Message,
}).make({
  init: () => ({ last: 'none' }),
  update: {
    PickedDate: ($) => $.model,
    PickedRange: ($) => $.model,
    Changed: ($, { value }) => $.evolve({ last: value }),
  },
  view: (h, model) =>
    h.view
      .style({ width: 320, gap: 16, padding: 16, alignItems: 'flex-start' })
      .children(
        TimePicker(h, { key: 'default', onChange: (value) => Message.Changed({ value }) }),
        TimePicker(h, { key: 'evening', value: '17:45' }),
        TimePicker(h, { key: 'disabled', value: '09:30', disabled: true }),
        h.text.style(note(h.reads.theme)).children(`Last: ${model.last}`),
      ),
});

export function galleryCalendar<M>(h: ThemedH<M>) {
  return {
    calendar: () => CalendarDemo(h, { key: 'gallery-calendar' }),
    'calendar-props': () => CalendarPropsDemo(h, { key: 'gallery-calendar-props' }),
    'calendar-variants': () => CalendarVariantsDemo(h, { key: 'gallery-calendar-variants' }),
    'date-picker': () => PickerDemo(h, { key: 'gallery-date-picker' }),
    'data-range-picker': () =>
      h.view.style({ padding: 16 }).children(DataRangePicker(h, { key: 'range', today })),
    'time-picker': () => TimeDemo(h, { key: 'gallery-time-picker' }),
  };
}
