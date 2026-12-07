import * as Native from '@effect/ui-native/Native';
import * as NativeApp from '@effect/ui-native/NativeApp';
import type { ShowFailure } from '@repo/application/ui/client';
import {
  startFailureDefinition,
  startFailureLogic,
  startFailureText,
  StartFailureMessage,
} from '@repo/application/ui/start-failure';
import { Button } from '@repo/design-system/ui/native/button';
import { Text } from '@repo/design-system/ui/native/text';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';

const StartFailureScreen = Native.component({
  ...startFailureDefinition,
  name: 'StartFailureScreen',
  reads: nativeThemeReads,
}).make({
  ...startFailureLogic,
  // A padded view that fills the surface, not a safe area, so the message keeps its place on any inset.
  view: (h) =>
    h.view
      .style({
        flex: 1,
        padding: 32,
        justifyContent: 'center',
        gap: 16,
        backgroundColor: h.reads.theme.bg,
      })
      .children(
        Text(h).prop('role', 'alert').children(startFailureText(h.props.reason)),
        Button(h, {
          label: 'Try again',
          variant: 'primary',
          onPress: StartFailureMessage.ClickedRetry(),
        }),
      ),
});

/** The mounted root: it owns the theme, so the screen reads the device's palette. */
const StartFailure = Native.component(startFailureDefinition).make({
  ...startFailureLogic,
  view: (h) =>
    NativeThemeProvider(h, {
      view: () =>
        StartFailureScreen(h, {
          props: { reason: h.props.reason },
          onEmit: { RequestedRetry: () => StartFailureMessage.ClickedRetry() },
        }),
    }),
});

/** Shows the start failure on the app's surface. */
export const showStartFailure: ShowFailure<NativeApp.Surface> = (reason, retry) =>
  NativeApp.mountEffect(StartFailure, { reason }, { onEmit: retry });
