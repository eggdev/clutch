import { Modal, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { formatLongDate, formatPPP } from '@repo/design-system/ui/date-picker-state';
import { Calendar } from '@repo/design-system/ui/native/calendar';
import { Icon } from '@repo/design-system/ui/native/icon';
import { button } from '@repo/design-system/ui/native/styles/button';
import { datePicker } from '@repo/design-system/ui/native/styles/date-picker';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Calendar as CalendarIcon } from 'lucide';

// Both native pickers: a button that opens a single-day calendar in a modal.
// A tap on the scrim or the back request closes it; a pick keeps it open, as
// the web popover does, and updates the button.

const DateSchema = Schema.declare((input): input is Date => input instanceof Date);
const message = UiSchema.TaggedEnum({
  SetOpen: { open: Schema.Boolean },
  Picked: { date: Schema.UndefinedOr(DateSchema) },
});
const events = UiSchema.TaggedEnum({ Changed: { date: Schema.UndefinedOr(DateSchema) } });

export const DatePickerControl = Native.component({
  name: 'DesignSystemDatePicker',
  reads: nativeThemeReads,
  props: Schema.Struct({
    id: Schema.String,
    today: DateSchema,
    value: Schema.UndefinedOr(DateSchema),
    placeholder: Schema.String,
    locale: Schema.UndefinedOr(Schema.String),
    disabled: Schema.Boolean,
    /** `date-picker`: the caller owns the day. `data-range-picker`: the picker keeps it. */
    kind: Schema.Literals(['date-picker', 'data-range-picker']),
    /** The caller hears picks, so the calendar shows `value`, not its own selection. */
    controlled: Schema.Boolean,
  }),
  model: Schema.Struct({ open: Schema.Boolean, date: Schema.UndefinedOr(DateSchema) }),
  message,
  events,
}).make({
  init: () => ({ open: false, date: undefined }),
  update: {
    SetOpen: ($, { open }) => ($.props.disabled && open ? $.model : $.evolve({ open })),
    Picked: ($, { date }) => $.evolve({ date }).emit(events.Changed({ date })),
  },
  view: (h, model) => {
    const { id, today, placeholder, disabled, kind, controlled } = h.props;
    const { theme } = h.reads;
    const s = datePicker(theme);
    const b = button(theme);
    const keeps = kind === 'data-range-picker';
    const shown = keeps ? model.date : h.props.value;
    const variant = keeps ? b.outline : b.secondary;
    const format = keeps ? formatPPP : (date: Date) => formatLongDate(date, h.props.locale);
    const label = shown === undefined ? placeholder : format(shown);
    const trigger = disabled ? h.view : Pressable(h, { onPress: message.SetOpen({ open: true }) });
    return h.view.children(
      trigger
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .prop('accessibilityState', { disabled, expanded: model.open })
        .style({
          ...b.base.view,
          ...variant.view,
          ...b.regular.view,
          ...s.trigger.view,
          ...(keeps ? s.rangeTrigger.view : {}),
          ...(disabled ? b.disabled.view : {}),
        })
        .children(
          h.view
            .style(s.icon.view)
            .children(Icon(h, { icon: CalendarIcon, size: 16, color: theme.fgMuted })),
          h.text
            .style({
              ...b.base.text,
              ...variant.text,
              ...s.trigger.text,
              ...(shown === undefined ? s.placeholder.text : {}),
            })
            .children(label),
        ),
      model.open &&
        Modal(h, {
          onRequestClose: message.SetOpen({ open: false }),
          transparent: true,
          animationType: theme.reducedMotion ? 'none' : 'fade',
          statusBarTranslucent: true,
        }).children(
          h.view.style({ flex: 1 }).children(
            Pressable(h, { onPress: message.SetOpen({ open: false }) })
              .prop('accessible', false)
              .style(s.backdrop.view),
            h.view
              .prop('pointerEvents', 'box-none')
              .style(s.modal.view)
              .children(
                h.view
                  .prop('accessibilityViewIsModal', true)
                  .style(s.sheet.view)
                  .children(
                    Calendar(h, {
                      key: `${id}-calendar`,
                      mode: 'single',
                      today,
                      selected: shown,
                      ...(keeps || controlled
                        ? {
                            onSelect: (date) =>
                              message.Picked({ date: date instanceof Date ? date : undefined }),
                          }
                        : {}),
                    }),
                  ),
              ),
          ),
        ),
    );
  },
});
