import { Command, Component, Head, Router, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { OpenNotes } from '@features/notes/gate';
import { generalSpaceId } from '@repo/access/contract/access';
import { AppRoute } from '@repo/application/ui/routes';
import { Button, Screen, Text } from '@repo/design-system/ui/web';
import { Reports } from '@repo/sync/ui/reports';
import { Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';

const NotesScreen = Component.lazy('NotesScreen', async () => {
  const feature = await import('@features/notes/web/notes-screen');
  return feature.NotesScreen;
});

const HomeMessage = UiSchema.TaggedEnum({ ClickedOpenNotes: {} });
const Home = Html.component({ name: 'Home', model: Schema.Null, message: HomeMessage })
  .make({
    init: () => null,
    update: { ClickedOpenNotes: ($) => $.run(OpenNotes.make({ spaceId: generalSpaceId })) },
    view: (h) =>
      Screen(h).children(
        h.section
          .class('flex flex-col items-start gap-4 px-4')
          .children(
            h.div
              .class('flex flex-col gap-2')
              .children(
                h.h1.class('text-heading font-semibold').children('Clutch'),
                Text(h)
                  .class('text-fg-muted')
                  .children(
                    'Notes that work offline. Each change shows at once and reaches your other devices in the background.',
                  ),
              ),
            Button(h, { primary: true, onPress: HomeMessage.ClickedOpenNotes() }).children(
              'Open notes',
            ),
          ),
      ),
  })
  .pipe(Component.provide(OpenNotes.layer));

const AppMessage = UiSchema.TaggedEnum({ ChangedRoute: { route: AppRoute }, ClickedHome: {} });
export const App = Html.component({
  name: 'App',
  queries: { reports: { query: Reports, args: () => ({}) } },
  props: Schema.Struct({ route: AppRoute }),
  model: Schema.Struct({ route: AppRoute }),
  message: AppMessage,
})
  .make({
    init: ($) => ({ route: $.props.route }),
    update: {
      ChangedRoute: ($, { route }) => $.evolve({ route }),
      ClickedHome: ($) => $.run(Router.push(AppRoute, AppRoute.Home()).pipe(Command.asNoop)),
    },
    subscriptions: ({ model }) => [
      Router.subscription(AppRoute, model.route, (route) => AppMessage.ChangedRoute({ route })),
    ],
    head: () => [Head.title('Clutch')],
    view: (h, { route }) =>
      h.div.class('min-h-dvh bg-bg text-fg').children(
        AsyncResult.match(h.queries.reports, {
          onInitial: () => null,
          onFailure: () => null,
          onSuccess: ({ value }) =>
            value.length > 0 ? h.p.attr('role', 'alert').children(value.join(' ')) : undefined,
        }),
        h.header
          .class('border-b border-line bg-surface')
          .children(
            h.nav
              .class('mx-auto max-w-4xl px-6 py-3')
              .children(
                h.a
                  .attr('href', '/')
                  .class('font-sans text-label font-semibold text-fg focus-visible:shadow-focus')
                  .children('Clutch'),
              ),
          ),
        AppRoute.match(route, {
          Home: () => Home(h, {}),
          Notes: ({ search }) =>
            NotesScreen(h, {
              key: search.space || generalSpaceId,
              props: { spaceId: search.space || generalSpaceId },
              fallback: (result) =>
                h.p
                  .attr('role', 'status')
                  .children(
                    result._tag === 'Failure'
                      ? 'Could not load notes. Reload the app to try again.'
                      : 'Loading notes…',
                  ),
            }),
          NotFound: () =>
            Screen(h).children(
              h.h1.children('Page not found'),
              Button(h, { onPress: AppMessage.ClickedHome() }).children('Go home'),
            ),
        }),
      ),
  })
  .pipe(Component.provide(Reports.layer));
