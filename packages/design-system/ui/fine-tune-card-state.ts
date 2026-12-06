import { defaultFineTuneType, fineTuneFields } from '@repo/design-system/ui/fine-tune-card-options';
import type {
  FineTuneFieldName,
  FineTuneSnapshot,
} from '@repo/design-system/ui/fine-tune-card-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

const FineTuneFieldSchema = Schema.Literals(['width', 'height', 'radius', 'opacity']);
const FineTuneLayoutSchema = Schema.Literals(['row', 'col', 'grid']);

export const FineTuneMessage = UiSchema.TaggedEnum({
  LayoutChanged: { value: FineTuneLayoutSchema },
  Scrubbed: { field: FineTuneFieldSchema, value: Schema.Number },
  Nudged: { field: FineTuneFieldSchema, delta: Schema.Number },
  Typed: { field: FineTuneFieldSchema, raw: Schema.String },
  MenuToggled: {},
  TypePicked: { item: Schema.String },
  ResetPressed: {},
  ApplyPressed: {},
});

export const FineTuneEvents = UiSchema.TaggedEnum({
  Applied: {
    layout: FineTuneLayoutSchema,
    width: Schema.Number,
    height: Schema.Number,
    radius: Schema.Number,
    opacity: Schema.Number,
    typeValue: Schema.String,
  },
  Reset: {},
});

export const fineTuneCardSpec = {
  name: 'DesignSystemFineTuneCard',
  props: Schema.Struct({
    target: Schema.String,
    typeOptions: Schema.Array(Schema.String),
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    layout: FineTuneLayoutSchema,
    width: Schema.Number,
    height: Schema.Number,
    radius: Schema.Number,
    opacity: Schema.Number,
    menuOpen: Schema.Boolean,
    typeValue: Schema.String,
    applied: Schema.Boolean,
  }),
  message: FineTuneMessage,
  events: FineTuneEvents,
} as const;

type Model = typeof fineTuneCardSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof FineTuneMessage.Type,
  typeof FineTuneEvents.Type,
  typeof fineTuneCardSpec.props.Type
>;

/** Clamp a numeric value to a field's configured `[min, max]` integer range. */
export const clampFineTuneField = (field: FineTuneFieldName, value: number) => {
  const spec = fineTuneFields[field];
  return Math.min(spec.max, Math.max(spec.min, Math.round(value)));
};

/** True when any parameter differs from its initial value. */
export const isFineTuneEdited = (model: Model) =>
  model.layout !== 'row' ||
  model.width !== fineTuneFields.width.start ||
  model.height !== fineTuneFields.height.start ||
  model.radius !== fineTuneFields.radius.start ||
  model.opacity !== fineTuneFields.opacity.start ||
  model.typeValue !== defaultFineTuneType;

const initialModel = (): Model => ({
  layout: 'row',
  width: fineTuneFields.width.start,
  height: fineTuneFields.height.start,
  radius: fineTuneFields.radius.start,
  opacity: fineTuneFields.opacity.start,
  menuOpen: false,
  typeValue: defaultFineTuneType,
  applied: false,
});

const patchField = (field: FineTuneFieldName, value: number) => {
  switch (field) {
    case 'width': {
      return { width: value, applied: false };
    }
    case 'height': {
      return { height: value, applied: false };
    }
    case 'radius': {
      return { radius: value, applied: false };
    }
    case 'opacity': {
      return { opacity: value, applied: false };
    }
  }
};

export const snapshotFromModel = (model: Model): FineTuneSnapshot => ({
  layout: model.layout,
  width: model.width,
  height: model.height,
  radius: model.radius,
  opacity: model.opacity,
  typeValue: model.typeValue,
});

export const fineTuneCardState = {
  init: initialModel,
  update: ($: Update, m: typeof FineTuneMessage.Type) => {
    switch (m._tag) {
      case 'LayoutChanged': {
        return $.evolve({ layout: m.value, applied: false });
      }
      case 'Scrubbed': {
        return $.evolve(patchField(m.field, clampFineTuneField(m.field, m.value)));
      }
      case 'Nudged': {
        const next = clampFineTuneField(m.field, $.model[m.field] + m.delta);
        return $.evolve(patchField(m.field, next));
      }
      case 'Typed': {
        const cleaned = m.raw.replaceAll(/[^\d-]/gu, '');
        if (cleaned === '' || cleaned === '-') {
          return $.model;
        }
        const parsed = Number(cleaned);
        if (Number.isNaN(parsed)) {
          return $.model;
        }
        return $.evolve(patchField(m.field, clampFineTuneField(m.field, parsed)));
      }
      case 'MenuToggled': {
        return $.evolve({ menuOpen: !$.model.menuOpen });
      }
      case 'TypePicked': {
        return $.evolve({ typeValue: m.item, menuOpen: false, applied: false });
      }
      case 'ResetPressed': {
        return $.evolve(initialModel()).emit(FineTuneEvents.Reset());
      }
      case 'ApplyPressed': {
        const snap = snapshotFromModel($.model);
        return $.evolve({ applied: true, menuOpen: false }).emit(FineTuneEvents.Applied(snap));
      }
    }
  },
};
