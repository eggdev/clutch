import { Command, Component, Router, UiSchema } from '@effect/ui';
import { Stack, StackSlide, StackSwipe } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as NativeRouter from '@effect/ui-native/NativeRouter';
import { Home, notesPage } from '@features/notes/native/pages';
import { AppRoute } from '@repo/application/ui/routes';
import {
  Button,
  Header,
  Heading,
  NativeThemeProvider,
  nativeThemeReads,
  Screen,
  Text,
} from '@repo/design-system/ui/native';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Reports } from '@repo/sync/ui/reports';
import { Effect, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';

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
/**
 * The app header, in the page's theme. It holds one control: Back while the stack can go back, or Home on a
 * page that a link opened with no history. Home itself shows none.
 */
const Navigation = Native.component({
  name: 'Navigation',
  props: Schema.Struct({
    canGoBack: Schema.Boolean,
    atHome: Schema.Boolean,
    alert: Schema.optional(Schema.String),
  }),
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
      Header(h).children(
        h.props.alert !== undefined &&
          Text(h)
            .prop('role', 'alert')
            .style({ paddingHorizontal: nativeMetrics.spacing * 4 })
            .children(h.props.alert),
        h.view
          .style({
            minHeight: nativeMetrics.controlHeight + nativeMetrics.spacing * 4,
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: nativeMetrics.spacing * 4,
          })
          .children(
            h.props.canGoBack
              ? Button(h, { label: 'Back', onPress: NavigationMessage.ClickedBack() })
              : !h.props.atHome &&
                  Button(h, { label: 'Home', onPress: NavigationMessage.ClickedHome() }),
          ),
      ),
  })
  .pipe(Component.provide(Navigate.layer));

const NotFound = Native.component({
  name: 'NotFound',
  model: Schema.Null,
  message: Schema.Never,
  reads: nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    Screen(h).children(
      h.view.style({ padding: 32 }).children(Heading(h).children('Page not found')),
    ),
});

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
          h.view.style({ flex: 1 }).children(
            Navigation(h, {
              props: {
                canGoBack: stack.length > 1,
                atHome: stack.at(-1)?.route._tag === 'Home',
                ...(AsyncResult.isSuccess(h.queries.reports) &&
                  h.queries.reports.value.length > 0 && {
                    alert: h.queries.reports.value.join(' '),
                  }),
              },
            }),
            Stack(h, {
              entries: stack,
              transition: StackSlide.slide({ swipeBack: StackSwipe.swipeBack() }),
              screen: (s, { route }) =>
                AppRoute.match(route, {
                  Home: () => Home(s, {}),
                  Notes: ({ search }) => notesPage(s, search.space),
                  NotFound: () => NotFound(s, {}),
                }),
            }),
          ),
      }),
  })
  .pipe(Component.provide(Reports.layer));
