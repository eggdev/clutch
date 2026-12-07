import { OpenNotes } from '@features/notes/gate';
import {
  HomeMessage,
  notesHomeDefinition,
  notesHomeLogic,
  notesHomeTagline,
  notesSpaceId,
} from '@features/notes/model/home';
import { landingPage } from '@features/notes/model/landing-page';
import { Badge } from '@repo/design-system/ui/web/badge';
import { Button } from '@repo/design-system/ui/web/button';
import { Card, CardContent, CardHeader } from '@repo/design-system/ui/web/card';
import { Screen } from '@repo/design-system/ui/web/screen';
import { Separator } from '@repo/design-system/ui/web/separator';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';

const landing = landingPage();

const foundations = [
  {
    title: 'Local-first pool',
    detail: 'Edits apply immediately in memory and reconcile in the background.',
  },
  {
    title: 'Cross-platform parity',
    detail: 'Shared Effect models and semantic tokens drive web and native together.',
  },
  {
    title: 'Keyboard-first craft',
    detail: 'Structured shortcuts, crisp focus rings, and quiet dark surfaces out of the box.',
  },
] as const;

export const Home = Html.component(notesHomeDefinition)
  .make({
    ...notesHomeLogic,
    view: (h) =>
      Screen(h).children(
        h.section.class('flex flex-col items-start gap-5 pt-2').children(
          Badge(h, { label: 'Local-first workspace', variant: 'secondary', size: 'sm', dot: true }),
          h.div
            .class('flex max-w-xl flex-col gap-2')
            .children(
              h.h1
                .class('text-heading font-semibold tracking-heading text-fg')
                .children(landing.title),
              h.p.class('text-label text-fg-muted').children(notesHomeTagline),
            ),
          Button(h, {
            label: landing.action,
            variant: 'primary',
            onPress: HomeMessage.ClickedOpenNotes(),
          }),
        ),
        Separator(h),
        h.section
          .attr('aria-label', 'Workspace highlights')
          .class('@container')
          .children(
            h.div.class('grid grid-cols-1 gap-4 @md:grid-cols-3').children(
              foundations.map((item) =>
                Card(h, { size: 'sm' })
                  .key(item.title)
                  .children(
                    CardHeader(h, { className: 'p-3 pb-1' }).children(
                      h.h2.class('text-label font-semibold text-fg').children(item.title),
                    ),
                    CardContent(h, { size: 'sm', className: 'px-3 pt-0 pb-3' }).children(
                      h.p.class('text-caption text-fg-muted').children(item.detail),
                    ),
                  ),
              ),
            ),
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
        .class('p-6 text-label text-fg-muted')
        .children(
          result._tag === 'Failure'
            ? 'Could not load notes. Reload the app to try again.'
            : 'Loading notes…',
        ),
  });
