import type { EventCalendarOptions } from '@repo/design-system/ui/event-calendar-options';
import {
  eventCalendarBehavior,
  eventCalendarBindings,
  eventCalendarLoadingShape,
  eventCalendarMessage as message,
  eventCalendarScene,
  eventCalendarSpec,
} from '@repo/design-system/ui/event-calendar-state';
import { scheduling as s } from '@repo/design-system/ui/styles/scheduling';
import { Button } from '@repo/design-system/ui/web/button';
import { dataError } from '@repo/design-system/ui/web/internal/data-state';
import { calendarBody } from '@repo/design-system/ui/web/internal/event-calendar-views';
import {
  cls,
  detail,
  loadingBody,
  toolbar,
} from '@repo/design-system/ui/web/internal/scheduling-parts';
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
          viewsLabel: scene.labels.views,
          words: scene.labels,
          views: (['month', 'week', 'day', 'agenda'] as const).map((view) => ({
            label: scene.labels[view],
            active: view === scene.view,
            press: message.ViewChosen({ view }),
          })),
          extra: h.props.canCreate
            ? [
                Button(h, {
                  variant: 'primary',
                  size: 'sm',
                  label: scene.labels.newEvent,
                  onPress: message.Created(),
                }),
              ]
            : [],
        }),
        h.props.status === 'error'
          ? dataError(h, {
              message: h.props.errorMessage === '' ? scene.labels.error : h.props.errorMessage,
              retryLabel: scene.labels.retry,
              onRetry: h.props.canRetry ? message.Retried() : undefined,
            })
          : null,
        h.props.status === 'loading'
          ? loadingBody(
              h,
              scene.labels.loading,
              eventCalendarLoadingShape(scene.view, h.props.dayStartHour, h.props.dayEndHour),
            )
          : null,
        h.props.status === 'ready' ? calendarBody(h, scene) : null,
        selected === null
          ? null
          : detail(h, {
              color: selected.color,
              title: selected.title,
              lines: [scene.formatFull(selected.start), selected.range],
              close: message.Selected({ id: selected.id }),
              words: scene.labels,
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
