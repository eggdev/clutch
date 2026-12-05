import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const overlayMessage = UiSchema.TaggedEnum({ Shown: {}, SetOpen: { open: Schema.Boolean } });
export const overlayEvent = UiSchema.TaggedEnum({ Changed: { open: Schema.Boolean } });
export const overlaySpec = {
  name: 'DesignSystemOverlay',
  props: Schema.Struct({
    open: Schema.optional(Schema.Boolean),
    defaultOpen: Schema.optional(Schema.Boolean),
    modal: Schema.optional(Schema.Union([Schema.Boolean, Schema.Literal('trap-focus')])),
    kind: Schema.Literals(['dialog', 'alert', 'sheet', 'drawer']),
  }),
  model: Schema.Struct({ open: Schema.Boolean }),
  message: overlayMessage,
  events: overlayEvent,
} as const;
export type OverlayKind = typeof overlaySpec.props.Type.kind;
