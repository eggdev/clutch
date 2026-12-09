import { Modal, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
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
import { Button } from '@repo/design-system/ui/native/button';
import { Calendar } from '@repo/design-system/ui/native/calendar';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Label } from '@repo/design-system/ui/native/label';
import { button } from '@repo/design-system/ui/native/styles/button';
import { datePicker } from '@repo/design-system/ui/native/styles/date-picker';
import { field } from '@repo/design-system/ui/native/styles/field';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Calendar as CalendarIcon } from 'lucide';

const Control = Native.component({ ...dateRangePickerSpec, reads: nativeThemeReads }).make({
  ...dateRangePickerState,
  view: (h, model) => {
    const { labels, presets, disabled, locale, min, max, numberOfMonths, today } = h.props;
    const { theme } = h.reads;
    const s = datePicker(theme);
    const b = button(theme);
    const limits = rangeLimits(min, max);
    const range = shownRange(h.props, model);
    const label = formatDateRange(range, locale, labels);
    const trigger = disabled ? h.view : Pressable(h, { onPress: Message.SetOpen({ open: true }) });
    const id = h.id('date-range-picker');
    // The label shows above the trigger, as a form field's does.
    return h.view.style(field(theme).item.view).children(
      Label(h, { htmlFor: id, disabled }).children(h.props.label),
      trigger
        .prop('nativeID', id)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', `${h.props.label}, ${label}`)
        .prop('accessibilityState', { disabled, expanded: model.open })
        .style({
          ...b.base.view,
          ...b.secondary.view,
          ...b.regular.view,
          ...s.trigger.view,
          ...s.rangeTrigger.view,
          ...(disabled ? b.disabled.view : {}),
        })
        .children(
          h.view
            .style(s.icon.view)
            .children(Icon(h, { icon: CalendarIcon, size: 16, color: theme.fgMuted })),
          h.text
            .style({
              ...b.base.text,
              ...b.secondary.text,
              ...s.trigger.text,
              ...(range?.from === undefined ? s.placeholder.text : {}),
            })
            .children(label),
        ),
      model.open &&
        Modal(h, {
          onRequestClose: Message.SetOpen({ open: false }),
          transparent: true,
          animationType: theme.reducedMotion ? 'none' : 'fade',
          statusBarTranslucent: true,
        }).children(
          h.view.style({ flex: 1 }).children(
            Pressable(h, { onPress: Message.SetOpen({ open: false }) })
              .prop('accessible', false)
              .style(s.backdrop.view),
            h.view
              .prop('pointerEvents', 'box-none')
              .style(s.modal.view)
              .children(
                h.view
                  .prop('accessibilityViewIsModal', true)
                  .style({ ...s.sheet.view, ...s.rangeBody.view })
                  .children(
                    presets.length === 0
                      ? null
                      : h.view
                          .prop('accessibilityLabel', labels.presets)
                          .style(s.presets.view)
                          .children(
                            presets.map((preset) => {
                              const on = isPresetRange(range, preset.range);
                              return Pressable(h, {
                                onPress: Message.Preset({ range: preset.range }),
                                props: { hitSlop: 6 },
                              })
                                .key(preset.label)
                                .prop('accessible', true)
                                .prop('accessibilityRole', 'button')
                                .prop('accessibilityLabel', preset.label)
                                .prop('accessibilityState', { selected: on })
                                .style({ ...s.preset.view, ...(on ? s.presetOn.view : {}) })
                                .children(
                                  h.text
                                    .style({ ...s.preset.text, ...(on ? s.presetOn.text : {}) })
                                    .children(preset.label),
                                );
                            }),
                          ),
                    Calendar(h, {
                      key: 'calendar',
                      mode: 'range',
                      today,
                      selected: range,
                      month: model.month,
                      numberOfMonths: numberOfMonths ?? 1,
                      ...(limits.length === 0 ? {} : { disabled: limits }),
                      ...(min === undefined ? {} : { startMonth: min }),
                      ...(max === undefined ? {} : { endMonth: max }),
                      onMonthChange: (month) => Message.Paged({ month }),
                      onSelect: (selected) => Message.Picked({ range: asPickedRange(selected) }),
                    }),
                    range?.from === undefined
                      ? null
                      : h.view.style(s.rangeFooter.view).children(
                          Button(h, {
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
    );
  },
});

/**
 * A button that opens a range calendar in a modal, with the caller's presets
 * above it. The first day picked starts the range and the second ends it.
 * The caller owns `value` and hears each change as `onChange`.
 */
export function DateRangePicker<M>(h: ThemedH<M>, options: DateRangePickerOptions<M>) {
  return Control(h, {
    key: options.key ?? 'date-range-picker',
    props: dateRangePickerProps(options),
    onEmit: { Changed: ({ range }) => options.onChange?.(range) },
  });
}
