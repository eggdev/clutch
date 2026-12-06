import type { TimePickerOptions } from '@repo/design-system/ui/calendar-options';
import { timePicker as styles } from '@repo/design-system/ui/styles/time-picker';
import {
  timePickerMessage,
  timePickerSpec,
  timePickerState,
  twoDigits,
} from '@repo/design-system/ui/time-picker-state';
import { numberField } from '@repo/design-system/ui/web/internal/time-picker.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const Control = Html.component(timePickerSpec).make({
  ...timePickerState,
  view: (h, model) => {
    const { disabled, className } = h.props;
    const field = (label: string, min: string, max: string, value: number) =>
      h.input
        .attrs({
          type: 'number',
          min,
          max,
          'aria-label': label,
          disabled: disabled ? '' : undefined,
          class: stylex.props(styles.field, numberField.plain).className,
        })
        .value(twoDigits(value));
    return h.div
      .class(stylex.props(styles.root, disabled && styles.disabled).className, className)
      .children(
        field('Hours', '1', '12', model.hours).on('input', ({ value }) =>
          timePickerMessage.TypedHours({ value }),
        ),
        h.span.class(stylex.props(styles.colon).className).children(':'),
        field('Minutes', '0', '59', model.minutes).on('input', ({ value }) =>
          timePickerMessage.TypedMinutes({ value }),
        ),
        h.button
          .attrs({
            type: 'button',
            disabled: disabled ? '' : undefined,
            class: stylex.props(styles.period).className,
          })
          .on('click', timePickerMessage.TogglePeriod())
          .children(model.period),
      );
  },
});

/** An `HH:MM` field with an AM/PM toggle. `value` only seeds the time, as in the original. */
export function TimePicker<M>(h: Html.H<M>, options: TimePickerOptions<M>) {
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
