import { OpenAuth } from '@features/auth/gate';
import { signInPage, signUpPage } from '@features/auth/web/pages';
import { Home, notesPage } from '@features/notes/web/pages';
import { AppRoute } from '@repo/application/ui/routes';
import { appShortcuts } from '@repo/application/ui/shortcuts';
import { Button } from '@repo/design-system/ui/web/button';
import { Screen } from '@repo/design-system/ui/web/screen';
import { Reports } from '@repo/sync/ui/reports';
import { Layer, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Command, Component, Head, Router, UiSchema } from 'effect/ui';
import { Html, HtmlSubscription } from 'effect/ui/html';

const Gallery = Component.lazy('ComponentGallery', async () => {
  const { Gallery: loaded } = await import('@/src/gallery');
  return loaded;
});
function gallery<M>(h: Html.H<M>, name?: string) {
  return Gallery(h, {
    props: { name },
    fallback: (result) =>
      h.p
        .attr('role', 'status')
        .children(
          result._tag === 'Failure'
            ? 'Could not load the gallery. Reload to try again.'
            : 'Loading gallery…',
        ),
  });
}

const appName = 'Clutch';

const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  ClickedHome: {},
  ClickedSignIn: {},
  ClickedSignUp: {},
});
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
      ClickedSignIn: ($) => $.run(OpenAuth.make({ mode: 'sign-in' })),
      ClickedSignUp: ($) => $.run(OpenAuth.make({ mode: 'sign-up' })),
    },
    subscriptions: ({ model }) => [
      Router.subscription(AppRoute, model.route, (route) => AppMessage.ChangedRoute({ route })),
      HtmlSubscription.keySequences([
        {
          keys: appShortcuts['auth.signIn'].keys,
          whileTyping: appShortcuts['auth.signIn'].whileTyping,
          message: AppMessage.ClickedSignIn(),
        },
        {
          keys: appShortcuts['auth.signUp'].keys,
          whileTyping: appShortcuts['auth.signUp'].whileTyping,
          message: AppMessage.ClickedSignUp(),
        },
      ]),
    ],
    head: () => [Head.title(appName)],
    view: (h, { route }) =>
      h.div.class('min-h-dvh bg-bg text-fg').children(
        AsyncResult.match(h.queries.reports, {
          onInitial: () => null,
          onFailure: () => null,
          onSuccess: ({ value }) =>
            value.length > 0
              ? h.p
                  .attr('role', 'alert')
                  .class(
                    'fixed right-4 bottom-4 z-50 max-w-md rounded-surface border border-line bg-surface px-4 py-3 text-label text-fg shadow-raised',
                  )
                  .children(value.join(' '))
              : undefined,
        }),
        route._tag !== 'GalleryDemo' &&
          h.header.class('border-b border-line bg-surface').children(
            h.nav.class('mx-auto flex max-w-4xl items-center justify-between px-6 py-3').children(
              h.a
                .attr('href', '/')
                .class('font-sans text-label font-semibold text-fg focus-visible:shadow-focus')
                .children(appName),
              h.div.class('flex items-center gap-2').children(
                h.a.attr('href', AppRoute.Gallery.href()).children('Gallery'),
                route._tag !== 'SignIn' &&
                  Button(h, {
                    label: 'Sign in',
                    small: true,
                    shortcut: appShortcuts['auth.signIn'].display,
                    onPress: AppMessage.ClickedSignIn(),
                  }),
                route._tag !== 'SignUp' &&
                  Button(h, {
                    label: 'Sign up',
                    small: true,
                    shortcut: appShortcuts['auth.signUp'].display,
                    onPress: AppMessage.ClickedSignUp(),
                  }),
              ),
            ),
          ),
        AppRoute.match(route, {
          Gallery: () => gallery(h),
          GalleryDemo: ({ params }) => gallery(h, params.name),
          Home: () => Home(h, {}),
          Notes: ({ search }) => notesPage(h, search.space),
          SignIn: () => signInPage(h),
          SignUp: () => signUpPage(h),
          NotFound: () =>
            Screen(h).children(
              h.h1.children('Page not found'),
              Button(h, { label: 'Go home', onPress: AppMessage.ClickedHome() }),
            ),
        }),
      ),
  })
  .pipe(Component.provide(Layer.mergeAll(Reports.layer, OpenAuth.layer)));
