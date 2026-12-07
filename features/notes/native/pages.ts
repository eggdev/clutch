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
import { Button } from '@repo/design-system/ui/native/button';
import { Heading } from '@repo/design-system/ui/native/heading';
import { Screen } from '@repo/design-system/ui/native/screen';
import { Text } from '@repo/design-system/ui/native/text';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Component } from 'effect/ui';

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
            variant: 'primary',
            onPress: HomeMessage.ClickedOpenNotes(),
          }),
        ),
      ),
  })
  .pipe(Component.provide(OpenNotes.layer));

/** The notes of a space. */
export const notesPage = <M>(h: Native.H<M>, space: string | undefined) =>
  NotesScreen(h, { key: notesSpaceId(space), props: { spaceId: notesSpaceId(space) } });
