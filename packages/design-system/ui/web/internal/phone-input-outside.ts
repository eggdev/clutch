import { PhoneMessage } from '@repo/design-system/ui/phone-input-state';
import type { Cause } from 'effect';
import { Effect, Queue, Stream } from 'effect';
import { Mount } from 'effect/ui';

const pressedOutside = (node: unknown, target: EventTarget | null) =>
  node instanceof Node && !(target instanceof Node && node.contains(target));

const outsidePressHandler =
  (node: unknown, queue: Queue.Queue<typeof PhoneMessage.Type, Cause.Done>) =>
  (event: MouseEvent) => {
    if (pressedOutside(node, event.target)) {
      Queue.offerUnsafe(queue, PhoneMessage.PressedOutside());
    }
  };

/** A `mousedown` outside the control closes its country list, as the source's document listener does. */
export const OutsidePress = Mount.makeStream(
  'DesignSystemPhoneInputOutsidePress',
  { args: {} },
  (node: unknown) =>
    Stream.callback<typeof PhoneMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const handler = outsidePressHandler(node, queue);
          document.addEventListener('mousedown', handler);
          return handler;
        }),
        (handler) => Effect.sync(() => document.removeEventListener('mousedown', handler)),
      ),
    ),
);
