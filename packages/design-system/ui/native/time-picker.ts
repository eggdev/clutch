import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { TimePickerOptions } from '@repo/design-system/ui/calendar-options';
import { timePicker as timePickerStyles } from '@repo/design-system/ui/native/styles/time-picker';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import {
  shownTime,
  timePickerMessage,
  timePickerProps,
  timePickerSpec,
  timePickerState,
  twoDigits,
} from '@repo/design-system/ui/time-picker-state';

const Control = Native.component({ ...timePickerSpec, reads: nativeThemeReads }).make({
  ...timePickerState,
  view: (h, model) => {
    const { disabled, labels } = h.props;
    const time = shownTime(h.props, model);
    const period = time.period === 'AM' ? labels.am : labels.pm;
    const s = timePickerStyles(h.reads.theme);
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
      .prop('accessibilityLabel', labels.group)
      .style({ ...s.root.view, alignSelf: 'flex-start', ...(disabled ? s.disabled.view : {}) })
      .children(
        field(labels.hours, time.hours).on('input', ({ value }: { value: string }) =>
          timePickerMessage.TypedHours({ value }),
        ),
        h.text.style(s.colon.text).children(':'),
        field(labels.minutes, time.minutes).on('input', ({ value }: { value: string }) =>
          timePickerMessage.TypedMinutes({ value }),
        ),
        toggle
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', period)
          .prop('accessibilityState', { disabled })
          .style(s.period.view)
          .children(h.text.style(s.period.text).children(period)),
      );
  },
});

/**
 * An `HH:MM` field with an AM/PM toggle. A caller that passes `value` and
 * `onChange` owns the time; with `value` alone it seeds the picker's own.
 */
export function timePicker<M>(h: ThemedH<M>, options: TimePickerOptions<M>) {
  return Control(h, {
    key: options.key,
    props: timePickerProps(options),
    onEmit: { Changed: ({ value }) => options.onChange?.(value) },
  });
}
