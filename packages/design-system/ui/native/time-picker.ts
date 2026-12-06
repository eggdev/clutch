import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { TimePickerOptions } from '@repo/design-system/ui/calendar-options';
import { timePicker } from '@repo/design-system/ui/native/styles/time-picker';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import {
  timePickerMessage,
  timePickerSpec,
  timePickerState,
  twoDigits,
} from '@repo/design-system/ui/time-picker-state';

const Control = Native.component({ ...timePickerSpec, reads: nativeThemeReads }).make({
  ...timePickerState,
  view: (h, model) => {
    const { disabled } = h.props;
    const s = timePicker(h.reads.theme);
    const field = (label: string, value: number) =>
      h.input
        .prop('accessibilityLabel', label)
        .prop('keyboardType', 'number-pad')
        .prop('maxLength', 2)
        .prop('editable', !disabled)
        .style({ ...s.field.view, ...s.field.text })
        .value(twoDigits(value));
    const toggle = disabled ? h.view : Pressable(h, { onPress: timePickerMessage.TogglePeriod() });
    return h.view
      .style({ ...s.root.view, alignSelf: 'flex-start', ...(disabled ? s.disabled.view : {}) })
      .children(
        field('Hours', model.hours).on('input', ({ value }: { value: string }) =>
          timePickerMessage.TypedHours({ value }),
        ),
        h.text.style(s.colon.text).children(':'),
        field('Minutes', model.minutes).on('input', ({ value }: { value: string }) =>
          timePickerMessage.TypedMinutes({ value }),
        ),
        toggle
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', model.period)
          .prop('accessibilityState', { disabled })
          .style(s.period.view)
          .children(h.text.style(s.period.text).children(model.period)),
      );
  },
});

/** An `HH:MM` field with an AM/PM toggle. `value` only seeds the time, as in the original. */
export function TimePicker<M>(h: ThemedH<M>, options: TimePickerOptions<M>) {
  return Control(h, {
    key: options.key,
    props: {
      value: options.value ?? '12:00',
      disabled: options.disabled === true,
      className: options.className,
    },
    onEmit: { Changed: ({ value }) => options.onChange?.(value) },
  });
}
