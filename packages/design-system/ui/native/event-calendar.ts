import * as Native from '@effect/ui-native/Native';
import type { EventCalendarOptions } from '@repo/design-system/ui/event-calendar-options';
import {
  eventCalendarBehavior,
  eventCalendarBindings,
  eventCalendarLoadingShape,
  eventCalendarMessage as message,
  eventCalendarScene,
  eventCalendarSpec,
} from '@repo/design-system/ui/event-calendar-state';
import { Button } from '@repo/design-system/ui/native/button';
import { dataError } from '@repo/design-system/ui/native/internal/data-state';
import { calendarBody } from '@repo/design-system/ui/native/internal/event-calendar-views';
import {
  detail,
  loadingBody,
  toolbar,
} from '@repo/design-system/ui/native/internal/scheduling-parts';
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
export function EventCalendar<M>(h: ThemedH<M>, options: EventCalendarOptions<M>) {
  return Control(h, eventCalendarBindings(options));
}
