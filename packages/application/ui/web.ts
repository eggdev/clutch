import { BrowserHost, Html } from '@effect/ui/html';
import type { ShowFailure } from '@repo/application/ui/client';
import {
  startFailureDefinition,
  startFailureLogic,
  startFailureText,
  StartFailureMessage,
} from '@repo/application/ui/start-failure';
import { Button, Screen } from '@repo/design-system/ui/web';
import { Effect, Layer } from 'effect';

const StartFailure = Html.component(startFailureDefinition).make({
  ...startFailureLogic,
  view: (h) =>
    Screen(h).children(
      h.p.attr('role', 'alert').children(startFailureText(h.props.reason)),
      Button(h, { label: 'Try again', primary: true, onPress: StartFailureMessage.ClickedRetry() }),
    ),
});

/** Shows the start failure in the page's mount element. */
export const showStartFailure =
  (element: Element): ShowFailure<never> =>
  (reason, retry) =>
    BrowserHost.mount(StartFailure, { reason }, element, { onEmit: retry }).pipe(
      Layer.launch,
      Effect.forkScoped,
    );
