import { CalendarSelectionSchema } from '@repo/design-system/ui/calendar-state';
import { Calendar } from '@repo/design-system/ui/web/calendar';
import { DatePicker } from '@repo/design-system/ui/web/date-picker';
import { DateRangePicker } from '@repo/design-system/ui/web/date-range-picker';
import { TimePicker } from '@repo/design-system/ui/web/time-picker';
import { Muted } from '@repo/design-system/ui/web/typography';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { CalendarPropsDemo } from '@/src/gallery-calendar-props';
import { asDate, asRange, demo, label, rangePresets, today } from '@/src/gallery-calendar-styles';
import { CalendarVariantsDemo } from '@/src/gallery-calendar-variants';

const Message = UiSchema.TaggedEnum({
  PickedDate: { date: CalendarSelectionSchema },
  PickedRange: { range: CalendarSelectionSchema },
  Changed: { value: Schema.String },
});
const pickers = stylex.create({
  dates: { display: 'flex', flexDirection: 'column', gap: 16, width: 280 },
  times: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 16,
    width: 320,
  },
});
const CalendarDemo = Html.component({
  name: 'CalendarGallery',
  model: Schema.Struct({ date: CalendarSelectionSchema, range: CalendarSelectionSchema }),
  message: Message,
}).make({
  init: () => ({ date: new Date(2026, 11, 10), range: undefined }),
  update: {
    PickedDate: ($, { date }) => $.evolve({ date }),
    PickedRange: ($, { range }) => $.evolve({ range }),
    Changed: ($) => $.model,
  },
  view: (h, model) => {
    const date = asDate(model.date);
    const range = asRange(model.range);
    const framed = stylex.props(demo.framed).className;
    return h.div.class(stylex.props(demo.row).className).children(
      h.div.class(stylex.props(demo.column).className).children(
        Calendar(h, {
          key: 'single',
          mode: 'single',
          today,
          selected: date,
          onSelect: (value) => Message.PickedDate({ date: value }),
          disabled: { before: new Date(2026, 11, 3) },
          className: framed,
        }),
        h.p.class(stylex.props(demo.note).className).children(`Selected: ${label(date)}`),
      ),
      h.div.class(stylex.props(demo.column).className).children(
        Calendar(h, {
          key: 'range',
          mode: 'range',
          today,
          numberOfMonths: 2,
          selected: range,
          onSelect: (value) => Message.PickedRange({ range: value }),
          className: framed,
        }),
        h.p
          .class(stylex.props(demo.note).className)
          .children(`Range: ${label(range?.from)} to ${label(range?.to)}`),
      ),
    );
  },
});

const DatePickerDemo = Html.component({
  name: 'DatePickerGallery',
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
    return h.div.class(stylex.props(pickers.dates).className).children(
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
      h.p
        .class(stylex.props(demo.note).className)
        .children(`Picked: ${date ? date.toDateString() : 'none'}`),
    );
  },
});

/** The caller side of the range picker: it stores each change and shows the stored range. */
const DateRangeDemo = Html.component({
  name: 'DateRangePickerGallery',
  model: Schema.Struct({ range: CalendarSelectionSchema }),
  message: Message,
}).make({
  init: () => ({ range: undefined }),
  update: {
    PickedDate: ($) => $.model,
    PickedRange: ($, { range }) => $.evolve({ range }),
    Changed: ($) => $.model,
  },
  view: (h, model) => {
    const range = asRange(model.range);
    return h.div.class(stylex.props(pickers.dates).className).children(
      DateRangePicker(h, {
        key: 'main',
        label: 'Report period',
        today,
        value: range,
        onChange: (value) => Message.PickedRange({ range: value }),
        presets: rangePresets(today),
        max: today,
      }),
      DateRangePicker(h, {
        key: 'locked',
        label: 'Billing period',
        today,
        value: rangePresets(today)[0]?.range,
        disabled: true,
      }),
      Muted(h).children(`Range: ${label(range?.from)} to ${label(range?.to)}`),
    );
  },
});

const TimePickerDemo = Html.component({
  name: 'TimePickerGallery',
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
    h.div
      .class(stylex.props(pickers.times).className)
      .children(
        TimePicker(h, { key: 'default', onChange: (value) => Message.Changed({ value }) }),
        TimePicker(h, { key: 'evening', value: '17:45' }),
        TimePicker(h, { key: 'disabled', value: '09:30', disabled: true }),
        h.p.class(stylex.props(demo.note).className).children(`Last: ${model.last}`),
      ),
});

export function galleryCalendar<M>(h: Html.H<M>) {
  return {
    calendar: () => CalendarDemo(h, { key: 'gallery-calendar' }),
    'calendar-props': () => CalendarPropsDemo(h, { key: 'gallery-calendar-props' }),
    'calendar-variants': () => CalendarVariantsDemo(h, { key: 'gallery-calendar-variants' }),
    'date-picker': () => DatePickerDemo(h, { key: 'gallery-date-picker' }),
    'date-range-picker': () => DateRangeDemo(h, { key: 'gallery-date-range-picker' }),
    'time-picker': () => TimePickerDemo(h, { key: 'gallery-time-picker' }),
  };
}
