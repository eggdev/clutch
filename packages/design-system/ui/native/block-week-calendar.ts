import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  CALENDARS,
  VIEW_OPTIONS,
  calendarColors,
  monthDay,
  rangeLabel,
  timeRange,
  weekdayLong,
} from '@repo/design-system/ui/block-week-calendar-data';
import type { BlockWeekCalendarOptions } from '@repo/design-system/ui/block-week-calendar-options';
import {
  BlockWeekCalendarMessage as Message,
  blockWeekCalendarSpec,
  blockWeekCalendarState,
  blockWeekCalendarView,
} from '@repo/design-system/ui/block-week-calendar-state';
import { menuCheckboxItem, menuLabel } from '@repo/design-system/ui/menu-nodes';
import { blockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { dropdownMenu } from '@repo/design-system/ui/native/dropdown-menu';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import {
  renderNativeAgenda,
  renderNativeSchedule,
} from '@repo/design-system/ui/native/internal/block-week-calendar-views';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import {
  blockWeekCalendar as blockWeekCalendarStyles,
  blockWeekCalendarNative,
} from '@repo/design-system/ui/native/styles/block-week-calendar';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronLeft, ChevronRight, Globe, Plus } from 'lucide';

const Control = Native.component({ ...blockWeekCalendarSpec, reads: nativeThemeReads }).make({
  ...blockWeekCalendarState,
  view: (h, model) => {
    const { theme } = h.reads;
    const own = blockWeekCalendarStyles(theme);
    const over = blockWeekCalendarNative(theme);
    const chrome = blockChrome(theme);
    const s = {
      ...own,
      header: { ...own.header, view: { ...own.header.view, ...over.header.view } },
      toolbar: { ...own.toolbar, view: { ...own.toolbar.view, ...over.toolbar.view } },
      draftForm: { ...own.draftForm, view: { ...own.draftForm.view, ...over.draftForm.view } },
      draftBottom: {
        ...own.draftBottom,
        view: { ...own.draftBottom.view, ...over.draftBottom.view },
      },
    };
    const { view, days } = blockWeekCalendarView(model);
    const { draft } = model;

    const outlineBtn = {
      view: { ...chrome.button.view, ...chrome.h9.view, ...chrome.outline.view },
      text: { ...chrome.button.text, ...chrome.semibold.text, ...chrome.outline.text },
    };
    const primaryBtn = {
      view: { ...chrome.button.view, ...chrome.h9.view, ...chrome.primary.view },
      text: { ...chrome.button.text, ...chrome.semibold.text, ...chrome.primary.text },
    };
    const ghostBtn = {
      view: { ...chrome.button.view, ...chrome.h9.view, ...chrome.ghostOnFg.view },
      text: { ...chrome.button.text, ...chrome.ghostOnFg.text },
    };

    const draftForm =
      draft !== null && draft.ready
        ? h.view
            .key('draft-form')
            .style(s.draftForm.view)
            .children(
              h.view.style(s.draftTop.view).children(
                input(h)
                  .prop('accessibilityLabel', 'Event title')
                  .prop('placeholder', 'New visit')
                  .value(draft.title)
                  .on('input', ({ value }: { readonly value: string }) =>
                    Message.EditedTitle({ value }),
                  )
                  .on('submit', () => Message.Saved()),
                h.text
                  .style({ ...s.draftTime.text, fontVariant: ['tabular-nums'] })
                  .children(
                    `${weekdayLong(draft.day)}, ${monthDay(draft.day)}, ${timeRange(draft.start, draft.end)}`,
                  ),
              ),
              h.view.style(s.draftBottom.view).children(
                h.view
                  .prop('accessibilityRole', 'radiogroup')
                  .prop('accessibilityLabel', 'Calendar')
                  .style(s.calRadios.view)
                  .children(
                    CALENDARS.map((c, i) => {
                      const on = i === draft.cal;
                      const colors = calendarColors(i);
                      return Pressable(h, {
                        onPress: Message.PickedCalendar({ cal: i }),
                        props: { pressedStyle: { opacity: 0.75 } },
                      })
                        .key(`cal-${i}`)
                        .prop('accessible', true)
                        .prop('accessibilityRole', 'radio')
                        .prop('accessibilityLabel', c.name)
                        .prop('accessibilityState', { checked: on })
                        .style({ ...s.calRadio.view, ...(on && s.calRadioOn.view) })
                        .children(
                          h.view
                            .prop('accessible', false)
                            .style({ ...s.dot.view, backgroundColor: nativeColor(colors.solid) }),
                          h.text
                            .style({ ...s.calRadio.text, ...(on && s.calRadioOn.text) })
                            .children(c.name),
                        );
                    }),
                  ),
                h.view.style(s.draftActions.view).children(
                  Pressable(h, {
                    onPress: Message.Cancelled(),
                    props: { pressedStyle: { opacity: 0.7 } },
                  })
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', 'Cancel')
                    .style(ghostBtn.view)
                    .children(h.text.style(ghostBtn.text).children('Cancel')),
                  Pressable(h, {
                    onPress: Message.Saved(),
                    props: { pressedStyle: { opacity: 0.85 } },
                  })
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', 'Save')
                    .style(primaryBtn.view)
                    .children(h.text.style(primaryBtn.text).children('Save')),
                ),
              ),
            )
        : null;

    return h.view
      .key('week-calendar')
      .prop('accessibilityLabel', 'Harbour Street clinic calendar')
      .style(chrome.card.view)
      .children(
        h.view
          .style(s.header.view)
          .children(
            h.text
              .prop('accessibilityRole', 'header')
              .style(chrome.title.text)
              .children('Harbour Street clinic'),
            h.view
              .style(s.tz.view)
              .children(
                icon(h, { icon: Globe, size: 14, color: theme.fgMuted }),
                h.text.style(s.tz.text).children('London time'),
              ),
          ),
        h.view.style(s.toolbar.view).children(
          h.view.style(s.navGroup.view).children(
            Pressable(h, {
              onPress: Message.WentToday(),
              props: { pressedStyle: { opacity: 0.8 } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', 'Today')
              .style(outlineBtn.view)
              .children(h.text.style(outlineBtn.text).children('Today')),
            Pressable(h, {
              onPress: Message.Stepped({ dir: -1 }),
              props: { hitSlop: 8, pressedStyle: { opacity: 0.7 } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', 'Previous range')
              .style({ ...chrome.button.view, ...s.iconBtn.view })
              .children(icon(h, { icon: ChevronLeft, size: 16, color: theme.fg })),
            Pressable(h, {
              onPress: Message.Stepped({ dir: 1 }),
              props: { hitSlop: 8, pressedStyle: { opacity: 0.7 } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', 'Next range')
              .style({ ...chrome.button.view, ...s.iconBtn.view })
              .children(icon(h, { icon: ChevronRight, size: 16, color: theme.fg })),
            h.text
              .prop('accessibilityLiveRegion', 'polite')
              .style({ ...s.rangeLabel.text, fontVariant: ['tabular-nums'] })
              .children(rangeLabel(view, days)),
          ),
          h.view.style(s.rightGroup.view).children(
            blockRangePicker(h, {
              key: 'week-calendar-view',
              label: 'View',
              value: view,
              options: VIEW_OPTIONS,
              onChange: (value) => Message.Viewed({ view: value }),
            }),
            dropdownMenu(h, {
              key: 'week-calendar-calendars',
              trigger: { label: 'Calendars', variant: 'outline' },
              nodes: [
                menuLabel({}, 'Show calendars'),
                ...CALENDARS.map((c, i) =>
                  menuCheckboxItem<typeof Message.Type>({
                    value: `cal-${i}`,
                    label: c.name,
                    checked: !model.hidden.includes(i),
                    onCheckedChange: (checked) => Message.Toggled({ cal: i, shown: checked }),
                  }),
                ),
              ],
            }),
            Pressable(h, {
              onPress: Message.NewEvent(),
              props: { pressedStyle: { opacity: 0.85 } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', 'New event')
              .style(primaryBtn.view)
              .children(
                icon(h, { icon: Plus, size: 16, color: theme.onAccent }),
                h.text.style(primaryBtn.text).children('New event'),
              ),
          ),
        ),
        draftForm,
        view === 'agenda' ? renderNativeAgenda(h, model) : renderNativeSchedule(h, model),
      );
  },
});

/**
 * Clinic week calendar: switch between week, work week, day and agenda views,
 * filter calendars, pick days and create new events.
 */
export function blockWeekCalendar<M>(h: ThemedH<M>, options: BlockWeekCalendarOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
