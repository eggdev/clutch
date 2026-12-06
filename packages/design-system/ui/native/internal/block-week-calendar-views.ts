import { Pressable } from '@effect/ui-native/kit';
import {
  TODAY,
  calendarColors,
  dayNumber,
  monthDay,
  timeRange,
  weekdayLong,
  weekdayShort,
} from '@repo/design-system/ui/block-week-calendar-data';
import {
  BlockWeekCalendarMessage as Message,
  blockWeekCalendarView,
} from '@repo/design-system/ui/block-week-calendar-state';
import type { BlockWeekCalendarModel } from '@repo/design-system/ui/block-week-calendar-state';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockWeekCalendar } from '@repo/design-system/ui/native/styles/block-week-calendar';
import {
  blockWeekCalendarBody,
  blockWeekCalendarBodyNative,
} from '@repo/design-system/ui/native/styles/block-week-calendar-body';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

type H = ThemedH<typeof Message.Type>;

export function renderNativeSchedule(h: H, model: BlockWeekCalendarModel) {
  const { theme } = h.reads;
  const s = blockWeekCalendar(theme);
  const b = blockWeekCalendarBody(theme);
  const { days, first, last, shownVisits, shownAllDay } = blockWeekCalendarView(model);
  const activeDay = days.includes(model.anchor) ? model.anchor : first;
  const activeAllDay = shownAllDay.filter((a) => a.to >= first && a.from <= last);
  const activeVisits = shownVisits
    .filter((v) => v.day === activeDay)
    .toSorted((a, c) => a.start - c.start);

  return h.view.key('schedule').children(
    h.view.style(b.nativeDayStrip.view).children(
      days.map((day) => {
        const today = day === TODAY;
        const selected = day === activeDay;
        return Pressable(h, {
          onPress: Message.Picked({ day }),
          props: { pressedStyle: { opacity: 0.7 } },
        })
          .key(`head-${day}`)
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', `${weekdayLong(day)}, ${monthDay(day)}`)
          .prop('accessibilityState', { selected })
          .style(s.dayCell.view)
          .children(
            h.text
              .style({ ...s.weekday.text, ...(today && s.weekdayToday.text) })
              .children(weekdayShort(day)),
            h.view
              .style({
                ...s.dayNumWrap.view,
                ...(today && s.dayNumToday.view),
                ...(selected && !today && s.dayNumSelected.view),
              })
              .children(
                h.text
                  .style({
                    ...s.dayNum.text,
                    ...(today && s.dayNumOnAccent.text),
                    fontVariant: ['tabular-nums'],
                  })
                  .children(String(dayNumber(day))),
              ),
          );
      }),
    ),
    activeAllDay.length === 0
      ? null
      : h.view
          .prop('accessibilityLabel', 'All-day events')
          .style(b.nativeAllDayList.view)
          .children(
            activeAllDay.map((a) => {
              const colors = calendarColors(a.cal);
              return h.view
                .key(a.id)
                .style({
                  ...b.allDayPill.view,
                  borderLeftColor: nativeColor(colors.solid),
                  backgroundColor: nativeColor(colors.tint),
                })
                .children(
                  h.text
                    .style(b.allDayPill.text)
                    .children(`${a.title} (${monthDay(a.from)} to ${monthDay(a.to)})`),
                );
            }),
          ),
    h.view
      .prop('accessibilityLabel', `Events on ${weekdayLong(activeDay)}, ${monthDay(activeDay)}`)
      .style(b.nativeVisits.view)
      .children(
        activeVisits.length === 0
          ? h.text.style(b.agendaEmpty.text).children('Nothing booked')
          : activeVisits.map((v) => {
              const colors = calendarColors(v.cal);
              return h.view
                .key(v.id)
                .prop('accessible', true)
                .prop(
                  'accessibilityLabel',
                  `${v.title}, ${colors.name}, ${timeRange(v.start, v.end)}`,
                )
                .style({
                  ...b.nativeVisitCard.view,
                  borderLeftColor: nativeColor(colors.solid),
                  backgroundColor: nativeColor(colors.tint),
                })
                .children(
                  h.text.style(b.visitTitle.text).children(v.title),
                  h.text
                    .style({ ...b.visitTime.text, fontVariant: ['tabular-nums'] })
                    .children(`${timeRange(v.start, v.end)} · ${colors.name}`),
                );
            }),
      ),
  );
}

export function renderNativeAgenda(h: H, model: BlockWeekCalendarModel) {
  const { theme } = h.reads;
  const s = blockWeekCalendar(theme);
  const bodyOwn = blockWeekCalendarBody(theme);
  const bodyOver = blockWeekCalendarBodyNative(theme);
  const { days, shownVisits } = blockWeekCalendarView(model);

  return h.view
    .key('agenda')
    .prop('accessibilityLabel', 'Agenda')
    .style({ ...bodyOwn.agendaWrap.view, ...bodyOver.agendaWrap.view })
    .children(
      days.map((day) => {
        const visits = shownVisits
          .filter((v) => v.day === day)
          .toSorted((a, c) => a.start - c.start);
        return h.view
          .key(`agenda-${day}`)
          .style({ ...bodyOwn.agendaDay.view, ...bodyOver.agendaDay.view })
          .children(
            h.text
              .prop('accessibilityRole', 'header')
              .style({ ...bodyOwn.agendaHeading.text, ...bodyOver.agendaHeading.view })
              .children(`${weekdayLong(day)}, ${monthDay(day)}`),
            visits.length === 0
              ? h.text.style(bodyOwn.agendaEmpty.text).children('Nothing booked')
              : h.view.style(bodyOwn.agendaList.view).children(
                  visits.map((v) => {
                    const colors = calendarColors(v.cal);
                    return h.view
                      .key(v.id)
                      .style(bodyOwn.agendaItem.view)
                      .children(
                        h.view
                          .prop('accessible', false)
                          .style({ ...s.dot.view, backgroundColor: nativeColor(colors.solid) }),
                        h.text
                          .style({
                            ...bodyOwn.agendaTime.text,
                            ...bodyOver.agendaTime.view,
                            fontVariant: ['tabular-nums'],
                          })
                          .children(timeRange(v.start, v.end)),
                        h.text.style(bodyOwn.agendaTitle.text).children(v.title),
                      );
                  }),
                ),
          );
      }),
    );
}
