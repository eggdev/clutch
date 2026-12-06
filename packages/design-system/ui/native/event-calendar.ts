import * as Native from '@effect/ui-native/Native';
import type { EventCalendarOptions } from '@repo/design-system/ui/event-calendar-options';
import {
  eventCalendarBehavior,
  eventCalendarBindings,
  eventCalendarMessage as message,
  eventCalendarScene,
  eventCalendarSpec,
  eventCalendarViews,
  text,
} from '@repo/design-system/ui/event-calendar-state';
import { Button } from '@repo/design-system/ui/native/button';
import { calendarBody } from '@repo/design-system/ui/native/internal/event-calendar-views';
import { detail, toolbar } from '@repo/design-system/ui/native/internal/scheduling-parts';
import { scheduling } from '@repo/design-system/ui/native/styles/scheduling';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';

const Control = Native.component({ ...eventCalendarSpec, reads: nativeThemeReads }).make({
  ...eventCalendarBehavior,
  view: (h, model) => {
    const scene = eventCalendarScene(h.props, model);
    const st = scheduling(h.reads.theme);
    const { selected } = scene;
    return h.view
      .style(st.root.view)
      .prop('accessibilityLabel', scene.label)
      .children(
        toolbar(h, {
          title: scene.title,
          today: message.WentToday(),
          step: (direction) => message.Stepped({ direction }),
          views: eventCalendarViews.map((view) => ({
            label: view.label,
            active: view.value === scene.view,
            press: message.ViewChosen({ view: view.value }),
          })),
          extra: [
            Button(h, {
              variant: 'default',
              size: 'sm',
              label: 'New event',
              onPress: message.Created(),
            }),
          ],
        }),
        calendarBody(h, scene),
        selected === null
          ? null
          : detail(h, {
              color: selected.color,
              title: selected.title,
              lines: [text.full(selected.start), selected.range],
              close: message.Selected({ id: selected.id }),
            }),
      );
  },
});

/**
 * An event calendar: a toolbar with Today, Previous and Next, a Month, Week,
 * Day and Agenda switch and a New event button over the days of the range.
 * Selecting an event opens its details under the calendar.
 */
export function EventCalendar<M>(h: ThemedH<M>, options: EventCalendarOptions<M>) {
  return Control(h, eventCalendarBindings(options));
}
