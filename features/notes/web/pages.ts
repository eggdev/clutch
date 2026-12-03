import { OpenNotes } from '@features/notes/gate';
import {
  HomeMessage,
  notesHomeDefinition,
  notesHomeLogic,
  notesHomeTagline,
  notesSpaceId,
} from '@features/notes/model/home';
import { landingPage } from '@features/notes/model/landing-page';
import { Button } from '@repo/design-system/ui/web/button';
import { Screen } from '@repo/design-system/ui/web/screen';
import { Text } from '@repo/design-system/ui/web/text';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';

const landing = landingPage();

export const Home = Html.component(notesHomeDefinition)
  .make({
    ...notesHomeLogic,
    view: (h) =>
      Screen(h).children(
        h.section.class('flex flex-col items-start gap-4 px-4').children(
          h.div
            .class('flex flex-col gap-2')
            .children(
              h.h1.class('text-heading font-semibold').children(landing.title),
              Text(h).class('text-fg-muted').children(notesHomeTagline),
            ),
          Button(h, {
            label: landing.action,
            primary: true,
            onPress: HomeMessage.ClickedOpenNotes(),
          }),
        ),
      ),
  })
  .pipe(Component.provide(OpenNotes.layer));

const NotesScreen = Component.lazy('NotesScreen', async () => {
  const feature = await import('@features/notes/web/notes-screen');
  return feature.NotesScreen;
});

/** The notes of a space. The screen's code loads on the first visit. */
export const notesPage = <M>(h: Html.H<M>, space: string | undefined) =>
  NotesScreen(h, {
    key: notesSpaceId(space),
    props: { spaceId: notesSpaceId(space) },
    fallback: (result) =>
      h.p
        .attr('role', 'status')
        .children(
          result._tag === 'Failure'
            ? 'Could not load notes. Reload the app to try again.'
            : 'Loading notes…',
        ),
  });
