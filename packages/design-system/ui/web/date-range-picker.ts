import type { DateRangePickerOptions } from '@repo/design-system/ui/date-range-picker-options';
import {
  asPickedRange,
  dateRangePickerMessage as Message,
  dateRangePickerProps,
  dateRangePickerSpec,
  dateRangePickerState,
  formatDateRange,
  isPresetRange,
  rangeLimits,
  shownRange,
} from '@repo/design-system/ui/date-range-picker-state';
import { datePicker as styles } from '@repo/design-system/ui/styles/date-picker';
import { field } from '@repo/design-system/ui/styles/field';
import { Button } from '@repo/design-system/ui/web/button';
import { Calendar } from '@repo/design-system/ui/web/calendar';
import { Icon } from '@repo/design-system/ui/web/icon';
import { dateRangePickerWeb as web } from '@repo/design-system/ui/web/internal/date-range-picker.stylex';
import { PickerPopover } from '@repo/design-system/ui/web/internal/picker-popover';
import { Label } from '@repo/design-system/ui/web/label';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Calendar as CalendarIcon } from 'lucide';

type Style = false | null | undefined | stylex.StaticStyles;
const css = (...parts: ReadonlyArray<Style>) => stylex.props(...parts).className;

const Control = Html.component(dateRangePickerSpec).make({
  ...dateRangePickerState,
  view: (c, model) => {
    const { labels, presets, disabled, locale, min, max, numberOfMonths, className } = c.props;
    const key = c.id('date-range-picker');
    const trigger = `${key}-trigger`;
    const limits = rangeLimits(min, max);
    const range = shownRange(c.props, model);
    // The label shows above the trigger, as a form field's does, and names it.
    return c.div.class(css(field.item)).children(
      Label(c, { htmlFor: trigger, disabled }).children(c.props.label),
      PickerPopover(c, {
        key: `${key}-popover`,
        align: 'start',
        view: (p) =>
          c.div.style({ display: 'contents' }).children(
            p
              .trigger(
                Button(c, {
                  variant: 'secondary',
                  disabled,
                  className: css(
                    styles.trigger,
                    styles.rangeTrigger,
                    range?.from === undefined && styles.placeholder,
                  ),
                }),
                { disabled },
              )
              .class(className)
              .attr('id', trigger)
              .attr('aria-label', `${c.props.label}, ${formatDateRange(range, locale, labels)}`)
              .children(
                Icon(c, { icon: CalendarIcon, size: 16, className: css(styles.icon) }),
                formatDateRange(range, locale, labels),
              ),
            p.content()?.children(
              c.div.class(css(styles.rangeBody, web.body)).children(
                presets.length === 0
                  ? null
                  : c.div
                      .attrs({ role: 'group', 'aria-label': labels.presets })
                      .class(css(styles.presets, web.presets))
                      .children(
                        presets.map((preset) => {
                          const on = isPresetRange(range, preset.range);
                          return c.button
                            .key(preset.label)
                            .attrs({ type: 'button', 'aria-pressed': on ? 'true' : 'false' })
                            .class(css(styles.preset, web.preset, on && styles.presetOn))
                            .on('click', Message.Preset({ range: preset.range }))
                            .children(preset.label);
                        }),
                      ),
                c.div.children(
                  Calendar(c, {
                    key: `${key}-calendar`,
                    mode: 'range',
                    today: c.props.today,
                    selected: range,
                    month: model.month,
                    numberOfMonths: numberOfMonths ?? 2,
                    ...(limits.length === 0 ? {} : { disabled: limits }),
                    ...(min === undefined ? {} : { startMonth: min }),
                    ...(max === undefined ? {} : { endMonth: max }),
                    onMonthChange: (month) => Message.Paged({ month }),
                    onSelect: (selected) => Message.Picked({ range: asPickedRange(selected) }),
                  }),
                  range?.from === undefined
                    ? null
                    : c.div.class(css(styles.rangeFooter, web.footer)).children(
                        Button(c, {
                          label: labels.clear,
                          variant: 'ghost',
                          size: 'sm',
                          onPress: Message.Picked({ range: undefined }),
                        }),
                      ),
                ),
              ),
            ),
          ),
      }),
    );
  },
});

/**
 * A button that opens a range calendar in a popover, with the caller's
 * presets in a row above it. The first day
 * picked starts the range and the second ends it. The caller owns `value`
 * and hears each change as `onChange`; `min` and `max` bound the days.
 */
export function DateRangePicker<M>(h: Html.H<M>, options: DateRangePickerOptions<M>) {
  const key = options.key ?? 'date-range-picker';
  return Control(h, {
    key,
    props: dateRangePickerProps(options),
    onEmit: { Changed: ({ range }) => options.onChange?.(range) },
  });
}
