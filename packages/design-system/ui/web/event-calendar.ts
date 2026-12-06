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
import { scheduling as s } from '@repo/design-system/ui/styles/scheduling';
import { Button } from '@repo/design-system/ui/web/button';
import { calendarBody } from '@repo/design-system/ui/web/internal/event-calendar-views';
import { cls, detail, toolbar } from '@repo/design-system/ui/web/internal/scheduling-parts';
import { Html } from 'effect/ui/html';

const Control = Html.component(eventCalendarSpec).make({
  ...eventCalendarBehavior,
  view: (h, model) => {
    const scene = eventCalendarScene(h.props, model);
    const { selected } = scene;
    return h.div
      .class(cls(s.root))
      .attrs({ role: 'region', 'aria-label': scene.label })
      .children(
        toolbar(h, {
          title: scene.title,
          today: message.WentToday(),
          step: (direction) => message.Stepped({ direction }),
          viewsLabel: 'View',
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
export function EventCalendar<M>(h: Html.H<M>, options: EventCalendarOptions<M>) {
  return Control(h, eventCalendarBindings(options));
}
