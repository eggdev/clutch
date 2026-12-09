import { Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';

/**
 * The loading-state sample's simulator: a gallery clock that ticks each
 * tenth of a second once Start is pressed. The loader keeps no clock of its
 * own, so the sample passes the seconds in.
 */
export const loadingSampleMessage = UiSchema.TaggedEnum({ Started: {}, Ticked: {} });
export const loadingSampleSpec = {
  name: 'GalleryLoadingState',
  model: Schema.Struct({ started: Schema.Boolean, ticks: Schema.Number }),
  message: loadingSampleMessage,
} as const;
type Model = typeof loadingSampleSpec.model.Type;

export const loadingSampleState = {
  init: (): Model => ({ started: false, ticks: 0 }),
  update: ($: { readonly model: Model }, message: typeof loadingSampleMessage.Type): Model =>
    loadingSampleMessage.match(message, {
      Started: () => ({ ...$.model, started: true }),
      Ticked: () => ({ ...$.model, ticks: $.model.ticks + 1 }),
    }),
  subscriptions: ({ model }: { readonly model: Model }) => [
    model.started &&
      Subscription.make(
        'gallery-loading-clock',
        Stream.tick('100 millis').pipe(Stream.map(() => loadingSampleMessage.Ticked())),
      ),
  ],
};

/** The seconds the sample's first loader shows. */
export const loadingSampleSeconds = (model: Model) => model.ticks / 10;
