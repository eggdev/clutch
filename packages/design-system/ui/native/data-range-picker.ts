import type { DataRangePickerOptions } from '@repo/design-system/ui/calendar-options';
import { DatePickerControl } from '@repo/design-system/ui/native/internal/date-picker-control';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** The original's Data Range Picker on native: one day in a modal, shown as date-fns `PPP`. */
export function DataRangePicker<M>(h: ThemedH<M>, options: DataRangePickerOptions) {
  const key = options.key ?? 'data-range-picker';
  return DatePickerControl(h, {
    key,
    props: {
      id: key,
      today: options.today,
      value: undefined,
      placeholder: 'Pick a date',
      locale: undefined,
      disabled: false,
      kind: 'data-range-picker',
      controlled: false,
    },
  });
}
