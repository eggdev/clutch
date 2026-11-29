import { Component, UiSchema } from '@effect/ui';
import { Stack, StackSlide, StackSwipe } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as NativeRouter from '@effect/ui-native/NativeRouter';
import { OpenNotes } from '@features/notes/gate';
import { NotesScreen } from '@features/notes/native/notes-screen';
import { generalSpaceId } from '@repo/access/contract/access';
import { Button, Screen, Text } from '@repo/design-system/ui/native';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native-theme';
import { Reports } from '@repo/sync/ui/reports';
import { Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';

import { AppRoute } from '@/src/routes';

const HomeMessage = UiSchema.TaggedEnum({ ClickedOpenNotes: {} });
const Home = Native.component({
  name: 'Home',
  model: Schema.Null,
  message: HomeMessage,
  reads: nativeThemeReads,
})
  .make({
    init: () => null,
    update: { ClickedOpenNotes: ($) => $.run(OpenNotes.make({ spaceId: generalSpaceId })) },
    view: (h) =>
      Screen(h, h.reads.theme).children(
        h.view.style({ padding: 32, gap: 16, alignItems: 'flex-start' }).children(
          Text(h, h.reads.theme)
            .prop('role', 'heading')
            .style({ fontSize: 28, fontWeight: '600' })
            .children('Clutch'),
          Text(h, h.reads.theme).children(
            'Notes that work offline. Each change shows at once and reaches your other devices in the background.',
          ),
          Button(h, h.reads.theme, {
            label: 'Open notes',
            primary: true,
            onPress: HomeMessage.ClickedOpenNotes(),
          }),
        ),
      ),
  })
  .pipe(Component.provide(OpenNotes.layer));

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
            AsyncResult.match(h.queries.reports, {
              onInitial: () => null,
              onFailure: () => null,
              onSuccess: ({ value }) =>
                value.length > 0
                  ? h.text.prop('role', 'alert').children(value.join(' '))
                  : undefined,
            }),
            Stack(h, {
              entries: stack,
              transition: StackSlide.slide({ swipeBack: StackSwipe.swipeBack() }),
              screen: (s, { route }) =>
                AppRoute.match(route, {
                  Home: () => Home(s, {}),
                  Notes: ({ search }) =>
                    NotesScreen(s, {
                      key: search.space || generalSpaceId,
                      props: { spaceId: search.space || generalSpaceId },
                    }),
                  NotFound: () => s.view.children(s.text.children('Page not found')),
                }),
            }),
          ),
      }),
  })
  .pipe(Component.provide(Reports.layer));
