import type { EventCalendarScene, SceneEvent } from '@repo/design-system/ui/event-calendar-state';
import {
  eventCalendarMessage as message,
  HOUR_HEIGHT,
  text,
} from '@repo/design-system/ui/event-calendar-state';
import {
  dot,
  fills,
  press,
  textStyle,
} from '@repo/design-system/ui/native/internal/scheduling-parts';
import { scheduling } from '@repo/design-system/ui/native/styles/scheduling';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

type H = ThemedH<typeof message.Type>;

/** One event as a button: a swatch, the title and, unless it lasts all day, the start time. */
function chip(h: H, event: SceneEvent, where: string) {
  const st = scheduling(h.reads.theme);
  return press(h, message.Selected({ id: event.id }), event.label, event.selected)
    .key(`${where}-${event.id}`)
    .style({ ...st.chip.view, ...(event.selected && st.chipSelected.view) })
    .children(
      dot(h, event.color),
      h.text.style(textStyle(st.chipText)).prop('numberOfLines', 1).children(event.title),
      event.time === '' ? null : h.text.style(textStyle(st.chipTime)).children(event.time),
    );
}

function month(h: H, scene: EventCalendarScene) {
  const st = scheduling(h.reads.theme);
  return h.view
    .key('month')
    .style(st.body.view)
    .prop('accessibilityLabel', scene.title)
    .children(
      h.view
        .style(st.rowLine.view)
        .children(
          scene.weekdays.map((name) =>
            h.text.key(name).style(textStyle(st.weekday)).children(name),
          ),
        ),
      scene.weeks.map((week) =>
        h.view
          .key(String(week[0]?.ms))
          .style(st.rowLine.view)
          .children(
            week.map((day) =>
              h.view
                .key(String(day.ms))
                .style({ ...st.cell.view, ...(day.outside && st.cellOutside.view) })
                .prop('accessibilityLabel', day.full)
                .children(
                  press(h, message.OpenedDay({ day: day.ms }), `Open ${day.full}`)
                    .style({ ...st.dayNumber.view, ...(day.today && st.dayNumberToday.view) })
                    .children(
                      h.text
                        .style(
                          textStyle(
                            st.dayNumberText,
                            day.outside && st.dayNumberTextOutside,
                            day.today && st.dayNumberTextToday,
                          ),
                        )
                        .children(day.number),
                    ),
                  day.chips.map((event) => chip(h, event, String(day.ms))),
                  day.more > 0
                    ? h.text.style(textStyle(st.more)).children(`+${day.more} more`)
                    : null,
                ),
            ),
          ),
      ),
    );
}

function column(h: H, scene: EventCalendarScene, index: number) {
  const day = scene.days[index];
  if (day === undefined) {
    return null;
  }
  const st = scheduling(h.reads.theme);
  return h.view
    .key(String(day.ms))
    .style({ ...st.column.view, height: (scene.minutes / 60) * HOUR_HEIGHT })
    .prop('accessibilityLabel', day.full)
    .children(
      scene.hours.map((hour, i) =>
        h.view
          .key(`line-${hour.key}`)
          .prop('accessibilityElementsHidden', true)
          .style({ ...st.gridLine.view, top: i * HOUR_HEIGHT }),
      ),
      day.placed.map(({ event, top, height, col, cols }) =>
        press(h, message.Selected({ id: event.id }), event.label, event.selected)
          .key(`block-${event.id}`)
          .style({
            ...st.block.view,
            ...(event.selected && st.blockSelected.view),
            top: (top / 60) * HOUR_HEIGHT,
            height: Math.max(20, (height / 60) * HOUR_HEIGHT),
            left: `${(col / cols) * 100}%`,
            width: `${100 / cols}%`,
          })
          .children(
            h.view.style({ ...st.blockBar.view, ...fills(st)[event.color] }),
            h.view
              .style(st.blockText.view)
              .children(
                h.text
                  .style(textStyle(st.blockTitle))
                  .prop('numberOfLines', 1)
                  .children(event.title),
                h.text
                  .style(textStyle(st.blockRange))
                  .prop('numberOfLines', 1)
                  .children(event.range),
              ),
          ),
      ),
      scene.nowDay === index && scene.nowTop !== null
        ? h.view
            .prop('accessibilityElementsHidden', true)
            .style({ ...st.nowLine.view, top: (scene.nowTop / 60) * HOUR_HEIGHT })
        : null,
    );
}

function timeGrid(h: H, scene: EventCalendarScene) {
  const st = scheduling(h.reads.theme);
  return h.view
    .key(scene.view)
    .style(st.body.view)
    .children(
      h.view.style(st.rowLine.view).children(
        h.view.style(st.gutter.view),
        scene.days.map((day) =>
          h.text
            .key(String(day.ms))
            .style(textStyle(st.headCell, day.today && st.headCellToday))
            .children(day.label),
        ),
      ),
      h.view.style(st.allDay.view).children(
        h.view
          .style(st.gutter.view)
          .children(h.text.style(textStyle(st.gutterLabel)).children('All day')),
        scene.days.map((day) =>
          h.view
            .key(String(day.ms))
            .style(st.allDayCell.view)
            .children(day.allDay.map((event) => chip(h, event, `all-${day.ms}`))),
        ),
      ),
      h.view.style(st.timeBody.view).children(
        h.view
          .style(st.gutter.view)
          .prop('accessibilityElementsHidden', true)
          .children(
            scene.hours.map((hour) =>
              h.view
                .key(hour.key)
                .style({ height: HOUR_HEIGHT })
                .children(h.text.style(textStyle(st.gutterLabel)).children(hour.label)),
            ),
          ),
        h.view
          .style(st.columns.view)
          .children(scene.days.map((_, index) => column(h, scene, index))),
      ),
    );
}

function agenda(h: H, scene: EventCalendarScene) {
  const st = scheduling(h.reads.theme);
  return h.view
    .key('agenda')
    .style(st.body.view)
    .prop('accessibilityLabel', scene.title)
    .children(
      scene.agenda.length === 0
        ? h.text.style(textStyle(st.empty)).children('No events')
        : scene.agenda.map((day) =>
            h.view
              .key(String(day.ms))
              .style(st.agendaDay.view)
              .prop('accessibilityLabel', day.full)
              .children(
                h.text
                  .style(textStyle(st.agendaHead, day.today && st.agendaToday))
                  .children(
                    `${text.weekdayLong(day.ms)}, ${text.monthShort(day.ms)} ${day.number}${day.today ? ' (today)' : ''}`,
                  ),
                day.events.map((event) =>
                  press(h, message.Selected({ id: event.id }), event.label, event.selected)
                    .key(event.id)
                    .style({
                      ...st.agendaRow.view,
                      ...(event.selected && st.agendaRowSelected.view),
                    })
                    .children(
                      dot(h, event.color),
                      h.text.style(textStyle(st.agendaTime)).children(event.range),
                      h.text.style(textStyle(st.agendaTitle)).children(event.title),
                    ),
                ),
              ),
          ),
    );
}

/** The days of the range, drawn as the view asks. */
export function calendarBody(h: H, scene: EventCalendarScene) {
  switch (scene.view) {
    case 'month': {
      return month(h, scene);
    }
    case 'agenda': {
      return agenda(h, scene);
    }
    case 'week':
    case 'day': {
      return timeGrid(h, scene);
    }
  }
}
