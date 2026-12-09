import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const eventCalendarMeta = {
  component: 'EventCalendar',
  whenNotToUse: [],
  aliases: ['scheduler', 'week calendar', 'agenda'],
  example:
    "EventCalendar(h, { key: 'event-calendar', today: now, events: model.events, defaultView: 'week', label: 'Team calendar', onEventCreate: (event) => CalendarMessage.Created({ event }) })",
} satisfies ComponentMeta;
