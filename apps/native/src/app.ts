import { Command, Component, Router, UiSchema } from '@effect/ui';
import { SafeArea, Stack, StackSlide, StackSwipe } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as NativeRouter from '@effect/ui-native/NativeRouter';
import { OpenNotes } from '@features/notes/gate';
import {
  HomeMessage,
  notesHomeDefinition,
  notesHomeLogic,
  notesSpaceId,
} from '@features/notes/model/home';
import { landingPage } from '@features/notes/model/landing-page';
import { NotesScreen } from '@features/notes/native/notes-screen';
import { AppRoute } from '@repo/application/ui/routes';
import { Button, Screen, Text } from '@repo/design-system/ui/native';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native-theme';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Reports } from '@repo/sync/ui/reports';
import { Effect, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';

const landing = landingPage();

const Home = Native.component({
  ...notesHomeDefinition,
  reads: nativeThemeReads,
})
  .make({
    ...notesHomeLogic,
    view: (h) =>
      Screen(h, h.reads.theme).children(
        h.view.style({ padding: 32, gap: 16, alignItems: 'flex-start' }).children(
          Text(h, h.reads.theme)
            .prop('role', 'heading')
            .style({ fontSize: 28, fontWeight: '600' })
            .children(landing.title),
          Text(h, h.reads.theme).children(
            'Notes that work offline. Each change shows at once and reaches your other devices in the background.',
          ),
          Button(h, h.reads.theme, {
            label: landing.action,
            primary: true,
            onPress: HomeMessage.ClickedOpenNotes(),
          }),
        ),
      ),
  })
  .pipe(Component.provide(OpenNotes.layer));

const NavigationMessage = UiSchema.TaggedEnum({ ClickedHome: {}, ClickedBack: {} });
class Navigate extends Command.Service<Navigate>()('Navigate', { args: { back: Schema.Boolean } }) {
  static readonly layer = this.toLayer(
    Router.Router.pipe(
      Effect.map(
        (router) =>
          ({ back }) =>
            back ? router.back : router.navigate('/'),
      ),
    ),
  );
}
const Navigation = Native.component({
  name: 'Navigation',
  props: Schema.Struct({ canGoBack: Schema.Boolean }),
  model: Schema.Null,
  message: NavigationMessage,
  reads: nativeThemeReads,
})
  .make({
    init: () => null,
    update: {
      ClickedHome: ($) => $.run(Navigate.make({ back: false })),
      ClickedBack: ($) => $.run(Navigate.make({ back: true })),
    },
    view: (h) =>
      h.view
        .style({ flexDirection: 'row', gap: 12, padding: 16 })
        .children(
          h.props.canGoBack &&
            Button(h, h.reads.theme, { label: 'Back', onPress: NavigationMessage.ClickedBack() }),
          Button(h, h.reads.theme, { label: 'Home', onPress: NavigationMessage.ClickedHome() }),
        ),
  })
  .pipe(Component.provide(Navigate.layer));

const Message = UiSchema.TaggedEnum({
  Navigated: { navigation: NativeRouter.Navigation(AppRoute) },
});
export const App = Native.component({
  name: 'App',
  queries: { reports: { query: Reports, args: () => ({}) } },
  props: Schema.Struct({
    stack: NativeRouter.Stack(AppRoute),
  }),
  model: NativeRouter.Stack(AppRoute),
  message: Message,
})
  .make({
    init: ($) => $.props.stack,
    update: {
      Navigated: ($, { navigation }) => $.set(NativeRouter.follow(AppRoute, $.model, navigation)),
    },
    subscriptions: ({ model }) => [
      NativeRouter.subscription(AppRoute, model, (navigation) => Message.Navigated({ navigation })),
    ],
    view: (h, stack) =>
      NativeThemeProvider(h, {
        view: () =>
          SafeArea(h)
            .style({ flex: 1 })
            .children(
              AsyncResult.match(h.queries.reports, {
                onInitial: () => null,
                onFailure: () => null,
                onSuccess: ({ value }) =>
                  value.length > 0
                    ? h.text
                        .style({ fontFamily: nativeMetrics.fontFamily })
                        .prop('role', 'alert')
                        .children(value.join(' '))
                    : undefined,
              }),
              Navigation(h, { props: { canGoBack: stack.length > 1 } }),
              Stack(h, {
                entries: stack,
                transition: StackSlide.slide({ swipeBack: StackSwipe.swipeBack() }),
                screen: (s, { route }) =>
                  AppRoute.match(route, {
                    Home: () => Home(s, {}),
                    Notes: ({ search }) =>
                      NotesScreen(s, {
                        key: notesSpaceId(search.space),
                        props: { spaceId: notesSpaceId(search.space) },
                      }),
                    NotFound: () => s.view.children(s.text.children('Page not found')),
                  }),
              }),
            ),
      }),
  })
  .pipe(Component.provide(Reports.layer));
