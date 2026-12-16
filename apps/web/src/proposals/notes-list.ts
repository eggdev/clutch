import * as Typography from '@repo/design-system/ui/web/typography';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

// Captures keep the external study out of the app's module graph, including in development.
const frames = [
  {
    name: 'Today',
    caption: 'Reading a shared handoff requires scrolling inside a list of editable fields.',
    phone: new URL('../../../../docs/design/proposals/notes-list/today-phone.png', import.meta.url),
    desktop: new URL(
      '../../../../docs/design/proposals/notes-list/today-desktop.png',
      import.meta.url,
    ),
  },
  {
    name: 'C. Relay Study 06',
    caption: 'Find the right row, change it in context and return to the same place.',
    phone: new URL('../../../../docs/design/proposals/notes-list/c-phone.png', import.meta.url),
    desktop: new URL('../../../../docs/design/proposals/notes-list/c-desktop.png', import.meta.url),
  },
];

export const NotesListProposal = Html.component({
  name: 'NotesListProposal',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({ Pressed: {} }),
}).make({
  init: () => null,
  update: { Pressed: ($) => $.model },
  view: (h) =>
    h.main.class('flex min-h-dvh flex-col gap-10 bg-bg p-6 text-fg').children(
      Typography.h1(h).children('Notes workspace'),
      frames.map(({ name, caption, phone, desktop }) =>
        h.section
          .key(name)
          .class('flex flex-col gap-3')
          .children(
            Typography.h2(h).children(name),
            Typography.muted(h).children(caption),
            h.div
              .class('flex flex-wrap items-start gap-4')
              .children(
                h.img
                  .attr('src', phone.href)
                  .attr('alt', `${name} on a phone`)
                  .class('w-97.5 max-w-full'),
                h.img
                  .attr('src', desktop.href)
                  .attr('alt', `${name} on desktop`)
                  .class('w-256 max-w-full'),
              ),
          ),
      ),
    ),
});
