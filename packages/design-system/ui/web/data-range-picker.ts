import type { DataRangePickerOptions } from '@repo/design-system/ui/calendar-options';
import {
  dataRangePickerSpec,
  dataRangePickerState,
  formatPPP,
  pickerMessage,
} from '@repo/design-system/ui/date-picker-state';
import { datePicker as styles } from '@repo/design-system/ui/styles/date-picker';
import { Button } from '@repo/design-system/ui/web/button';
import { Calendar } from '@repo/design-system/ui/web/calendar';
import { Icon } from '@repo/design-system/ui/web/icon';
import { PickerPopover } from '@repo/design-system/ui/web/internal/picker-popover';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Calendar as CalendarIcon } from 'lucide';

const Control = Html.component(dataRangePickerSpec).make({
  ...dataRangePickerState,
  view: (h, model) => {
    const { id, today } = h.props;
    const date = model.date instanceof Date ? model.date : undefined;
    return PickerPopover(h, {
      key: id,
      view: (p) =>
        h.div.style({ display: 'contents' }).children(
          p
            .trigger(
              Button(h, {
                variant: 'outline',
                className: stylex.props(
                  styles.trigger,
                  styles.rangeTrigger,
                  date === undefined && styles.placeholder,
                ).className,
              }),
            )
            .children(
              Icon(h, {
                icon: CalendarIcon,
                size: 16,
                className: stylex.props(styles.icon).className,
              }),
              date === undefined ? h.span.children('Pick a date') : formatPPP(date),
            ),
          p.content()?.children(
            Calendar(h, {
              key: `${id}-calendar`,
              mode: 'single',
              today,
              selected: date,
              onSelect: (value) =>
                pickerMessage.Picked({ date: value instanceof Date ? value : undefined }),
            }),
          ),
        ),
    });
  },
});

/** The original's Data Range Picker: despite its name, one day in a popover, shown as date-fns `PPP`. */
export function DataRangePicker<M>(h: Html.H<M>, options: DataRangePickerOptions) {
  return Control(h, {
    key: options.key,
    props: { id: h.id('data-range-picker', options.key), today: options.today },
  });
}
