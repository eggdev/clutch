import { Component } from '@effect/ui';
import * as Native from '@effect/ui-native/Native';
import { OpenNotes } from '@features/notes/gate';
import {
  HomeMessage,
  notesHomeDefinition,
  notesHomeLogic,
  notesHomeTagline,
  notesSpaceId,
} from '@features/notes/model/home';
import { landingPage } from '@features/notes/model/landing-page';
import { NotesScreen } from '@features/notes/native/notes-screen';
import { Button, Heading, nativeThemeReads, Screen, Text } from '@repo/design-system/ui/native';

const landing = landingPage();

export const Home = Native.component({ ...notesHomeDefinition, reads: nativeThemeReads })
  .make({
    ...notesHomeLogic,
    view: (h) =>
      Screen(h).children(
        h.view.style({ padding: 32, gap: 16, alignItems: 'flex-start' }).children(
          Heading(h).children(landing.title),
          Text(h).children(notesHomeTagline),
          Button(h, {
            label: landing.action,
            primary: true,
            onPress: HomeMessage.ClickedOpenNotes(),
          }),
        ),
      ),
  })
  .pipe(Component.provide(OpenNotes.layer));

/** The notes of a space. */
export const notesPage = <M>(h: Native.H<M>, space: string | undefined) =>
  NotesScreen(h, { key: notesSpaceId(space), props: { spaceId: notesSpaceId(space) } });
