import { notesHref, OpenNotes } from '@features/notes/gate';
import {
  HomeMessage,
  notesHomeDefinition,
  notesHomeLogic,
  notesHomeTagline,
  notesSpaceId,
} from '@features/notes/model/home';
import { landingPage } from '@features/notes/model/landing-page';
import { Alert } from '@repo/design-system/ui/web/alert';
import { Badge } from '@repo/design-system/ui/web/badge';
import { Button } from '@repo/design-system/ui/web/button';
import { Card } from '@repo/design-system/ui/web/card';
import { Screen } from '@repo/design-system/ui/web/screen';
import { SectionHeader } from '@repo/design-system/ui/web/section-header';
import { Separator } from '@repo/design-system/ui/web/separator';
import { Skeleton } from '@repo/design-system/ui/web/skeleton';
import { H1, Lead } from '@repo/design-system/ui/web/typography';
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

/** A plain click opens notes through the gate, which loads the space first; a modified click opens a tab. */
const openNotesOnPlainClick = ({ button, ctrl, meta, shift, alt }: Html.PointerPayload) =>
  button === 0 && !ctrl && !meta && !shift && !alt ? HomeMessage.ClickedOpenNotes() : undefined;

export const Home = Html.component(notesHomeDefinition)
  .make({
    ...notesHomeLogic,
    view: (h) =>
      Screen(h).children(
        h.section.class('flex flex-col items-start gap-5 pt-2').children(
          Badge(h, { label: 'Local-first workspace', variant: 'secondary', size: 'sm', dot: true }),
          h.div
            .class('flex max-w-xl flex-col gap-2')
            .children(H1(h).children(landing.title), Lead(h).children(notesHomeTagline)),
          Button(h, {
            label: landing.action,
            variant: 'primary',
            element: h.a
              .attr('href', notesHref(notesSpaceId()))
              .on('click', openNotesOnPlainClick, { preventDefault: true }),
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
                    SectionHeader(h, { title: item.title, description: item.detail, size: 'sm' }),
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

/** A skeleton block: `height` on its row, `width` on the block, so the block stays a layout child. */
const block = <M>(h: Html.H<M>, height: string, width: string) =>
  h.div.class(`flex ${height}`).children(Skeleton(h, { className: width }));

/** The notes screen in its own shape while its code loads: the title, the new-note card, the list and the spaces. */
const notesLoading = <M>(h: Html.H<M>) =>
  Screen(h)
    .class('@container')
    .children(
      h.div
        .attr('role', 'status')
        .class('flex flex-col gap-6 @xl:flex-row-reverse @xl:items-start @xl:gap-8')
        .children(
          h.span.class('sr-only').children('Loading notes…'),
          h.div
            .class('flex flex-col gap-4 @xl:min-w-0 @xl:flex-1')
            .children(
              block(h, 'h-10', 'w-40'),
              block(h, 'h-20', 'flex-1'),
              block(h, 'h-40', 'flex-1'),
            ),
          h.div.class('@xl:w-64 @xl:shrink-0').children(block(h, 'h-32', 'flex-1')),
        ),
    );

/** The notes of a space. The screen's code loads on the first visit. */
export const notesPage = <M>(h: Html.H<M>, space: string | undefined) =>
  NotesScreen(h, {
    key: notesSpaceId(space),
    props: { spaceId: notesSpaceId(space) },
    fallback: (result) =>
      result._tag === 'Failure'
        ? Screen(h).children(
            Alert(h, {
              variant: 'destructive',
              title: 'Could not load notes',
              description: 'Reload the app to try again.',
            }),
          )
        : notesLoading(h),
  });
