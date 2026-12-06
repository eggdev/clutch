import type { EventCalendarScene, SceneEvent } from '@repo/design-system/ui/event-calendar-state';
import {
  eventCalendarMessage as message,
  HOUR_HEIGHT,
  text,
} from '@repo/design-system/ui/event-calendar-state';
import { scheduling as s } from '@repo/design-system/ui/styles/scheduling';
import { cls, dot, fill, flag } from '@repo/design-system/ui/web/internal/scheduling-parts';
import { schedulingWeb as w } from '@repo/design-system/ui/web/internal/scheduling.stylex';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import type { Html } from 'effect/ui/html';

type H = Html.H<typeof message.Type>;
const px = (n: number) => `${n}px`;

/** One event as a button: a swatch, the title and, unless it lasts all day, the start time. */
function chip(h: H, event: SceneEvent, where: string) {
  return h.button
    .key(`${where}-${event.id}`)
    .attr('type', 'button')
    .attr('aria-pressed', flag(event.selected))
    .class(cls(s.chip, event.selected && s.chipSelected, w.control))
    .on('click', message.Selected({ id: event.id }))
    .children(
      dot(h, event.color),
      h.span.class(cls(s.chipText, w.truncate)).children(event.title),
      event.time === ''
        ? h.span.class(cls(a11y.hidden)).children(', all day')
        : h.span.class(cls(a11y.hidden)).children(', '),
      event.time === '' ? null : h.span.class(cls(s.chipTime)).children(event.time),
    );
}

function month(h: H, scene: EventCalendarScene) {
  return h.div
    .key('month')
    .class(cls(s.body, w.enter))
    .attrs({ role: 'grid', 'aria-label': scene.title })
    .children(
      h.div
        .class(cls(s.rowLine))
        .attr('role', 'row')
        .children(
          scene.weekdays.map((name) =>
            h.div.key(name).attr('role', 'columnheader').class(cls(s.weekday)).children(name),
          ),
        ),
      scene.weeks.map((week) =>
        h.div
          .key(String(week[0]?.ms))
          .class(cls(s.rowLine))
          .attr('role', 'row')
          .children(
            week.map((day) =>
              h.div
                .key(String(day.ms))
                .class(cls(s.cell, day.outside && s.cellOutside))
                .attr('role', 'gridcell')
                .children(
                  h.button
                    .attr('type', 'button')
                    .attr('aria-label', `Open ${day.full}`)
                    .class(cls(s.dayNumber, day.today && s.dayNumberToday, w.control))
                    .on('click', message.OpenedDay({ day: day.ms }))
                    .children(
                      h.span
                        .class(
                          cls(
                            s.dayNumberText,
                            day.outside && s.dayNumberTextOutside,
                            day.today && s.dayNumberTextToday,
                          ),
                        )
                        .children(day.number),
                    ),
                  day.chips.map((event) => chip(h, event, String(day.ms))),
                  day.more > 0 ? h.div.class(cls(s.more)).children(`+${day.more} more`) : null,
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
  const total = (scene.minutes / 60) * HOUR_HEIGHT;
  return h.div
    .key(String(day.ms))
    .class(cls(s.column))
    .attrs({ role: 'group', 'aria-label': day.full })
    .style({ height: px(total) })
    .children(
      scene.hours.map((hour, i) =>
        h.div
          .key(`line-${hour.key}`)
          .class(cls(s.gridLine))
          .attr('aria-hidden', 'true')
          .style({ top: px(i * HOUR_HEIGHT) }),
      ),
      day.placed.map(({ event, top, height, col, cols }) =>
        h.button
          .key(`block-${event.id}`)
          .attr('type', 'button')
          .attr('aria-pressed', flag(event.selected))
          .class(cls(s.block, event.selected && s.blockSelected, w.control))
          .style({
            top: px((top / 60) * HOUR_HEIGHT),
            height: px(Math.max(20, (height / 60) * HOUR_HEIGHT)),
            left: `${(col / cols) * 100}%`,
            width: `${100 / cols}%`,
          })
          .on('click', message.Selected({ id: event.id }))
          .children(
            h.span.class(cls(s.blockBar, fill(event.color))),
            h.span
              .class(cls(s.blockText))
              .children(
                h.span.class(cls(s.blockTitle, w.truncate)).children(event.title),
                h.span.class(cls(a11y.hidden)).children(', '),
                h.span.class(cls(s.blockRange, w.truncate)).children(event.range),
              ),
          ),
      ),
      scene.nowDay === index && scene.nowTop !== null
        ? h.div
            .class(cls(s.nowLine))
            .attr('aria-hidden', 'true')
            .style({ top: px((scene.nowTop / 60) * HOUR_HEIGHT) })
        : null,
    );
}

function timeGrid(h: H, scene: EventCalendarScene) {
  const gutter = () => h.div.class(cls(s.gutter));
  return h.div
    .key(scene.view)
    .class(cls(s.body, w.enter))
    .children(
      h.div.class(cls(s.rowLine)).children(
        gutter(),
        scene.days.map((day) =>
          h.div
            .key(String(day.ms))
            .class(cls(s.headCell, w.headCell, day.today && s.headCellToday))
            .children(day.label),
        ),
      ),
      h.div.class(cls(s.allDay)).children(
        gutter().children(h.span.class(cls(s.gutterLabel)).children('All day')),
        scene.days.map((day) =>
          h.div
            .key(String(day.ms))
            .class(cls(s.allDayCell))
            .children(day.allDay.map((event) => chip(h, event, `all-${day.ms}`))),
        ),
      ),
      h.div.class(cls(s.timeBody)).children(
        h.div
          .class(cls(s.gutter))
          .attr('aria-hidden', 'true')
          .children(
            scene.hours.map((hour) =>
              h.div
                .key(hour.key)
                .style({ height: px(HOUR_HEIGHT) })
                .children(h.span.class(cls(s.gutterLabel)).children(hour.label)),
            ),
          ),
        h.div.class(cls(s.columns)).children(scene.days.map((_, index) => column(h, scene, index))),
      ),
    );
}

function agenda(h: H, scene: EventCalendarScene) {
  return h.div
    .key('agenda')
    .class(cls(s.body, w.enter))
    .attrs({ role: 'group', 'aria-label': scene.title })
    .children(
      scene.agenda.length === 0
        ? h.div.class(cls(s.empty)).children('No events')
        : scene.agenda.map((day) =>
            h.div
              .key(String(day.ms))
              .class(cls(s.agendaDay))
              .attrs({ role: 'group', 'aria-label': day.full })
              .children(
                h.div
                  .class(cls(s.agendaHead, day.today && s.agendaToday))
                  .children(
                    `${text.weekdayLong(day.ms)}, ${text.monthShort(day.ms)} ${day.number}${day.today ? ' (today)' : ''}`,
                  ),
                day.events.map((event) =>
                  h.button
                    .key(event.id)
                    .attr('type', 'button')
                    .attr('aria-pressed', flag(event.selected))
                    .class(cls(s.agendaRow, event.selected && s.agendaRowSelected, w.control))
                    .on('click', message.Selected({ id: event.id }))
                    .children(
                      dot(h, event.color),
                      h.span.class(cls(s.agendaTime)).children(event.range),
                      h.span.class(cls(a11y.hidden)).children(', '),
                      h.span.class(cls(s.agendaTitle)).children(event.title),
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
