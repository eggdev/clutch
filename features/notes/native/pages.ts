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
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { heading } from '@repo/design-system/ui/native/heading';
import { screen } from '@repo/design-system/ui/native/screen';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { lead } from '@repo/design-system/ui/native/typography';
import { Component } from 'effect/ui';

const landing = landingPage();

export const Home = Native.component({ ...notesHomeDefinition, reads: nativeThemeReads })
  .make({
    ...notesHomeLogic,
    view: (h) =>
      screen(h).children(
        h.view
          .style({
            padding: nativeMetrics.spacing * 8,
            gap: nativeMetrics.spacing * 4,
            alignItems: 'flex-start',
          })
          .children(
            heading(h).children(landing.title),
            lead(h).children(notesHomeTagline),
            button(h, {
              label: landing.action,
              variant: 'primary',
              onPress: HomeMessage.ClickedOpenNotes(),
            }).prop('accessibilityRole', 'link'),
          ),
      ),
  })
  .pipe(Component.provide(OpenNotes.layer));

/** The notes of a space. */
export const notesPage = <M>(h: Native.H<M>, space: string | undefined) =>
  NotesScreen(h, { key: notesSpaceId(space), props: { spaceId: notesSpaceId(space) } });
