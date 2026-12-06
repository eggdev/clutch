import type { CompoundSelectOptions } from '@repo/design-system/ui/select-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';
import { Positioning } from 'effect/ui/kit';

export const SelectMessage = UiSchema.TaggedEnum({
  SetOpen: { open: Schema.Boolean },
  Pick: { value: Schema.String },
  PickAndClose: { value: Schema.String },
});
const SelectEvent = UiSchema.TaggedEnum({
  Open: { open: Schema.Boolean },
  Changed: { value: Schema.String },
});
const itemSchema = Schema.Struct({
  value: Schema.String,
  label: Schema.String,
  disabled: Schema.optional(Schema.Boolean),
});
export const selectSpec = {
  name: 'DesignSystemSelect',
  props: Schema.Struct({
    open: Schema.optional(Schema.Boolean),
    value: Schema.optional(Schema.String),
    defaultOpen: Schema.optional(Schema.Boolean),
    defaultValue: Schema.optional(Schema.String),
    disabled: Schema.optional(Schema.Boolean),
    items: Schema.Array(itemSchema),
    placeholder: Schema.optional(Schema.String),
    id: Schema.optional(Schema.String),
    ...Positioning.PositionerFields,
  }),
  model: Schema.Struct({ open: Schema.Boolean, value: Schema.NullOr(Schema.String) }),
  message: SelectMessage,
  events: SelectEvent,
} as const;
type Update = Component.Update<
  typeof selectSpec.model.Type,
  typeof SelectMessage.Type,
  typeof SelectEvent.Type,
  typeof selectSpec.props.Type
>;
export const selectState = {
  init: Component.define(selectSpec).init(($) => ({
    open: $.props.defaultOpen ?? false,
    value: $.props.defaultValue ?? null,
  })),
  update: ($: Update, m: typeof SelectMessage.Type) => {
    if (m._tag === 'SetOpen') {
      if ($.props.disabled && m.open) {
        return $.model;
      }
      return ($.props.open === undefined ? $.evolve({ open: m.open }) : $).emit(
        SelectEvent.Open({ open: m.open }),
      );
    }
    if (
      $.props.disabled ||
      !$.props.items.some((item) => item.value === m.value && !item.disabled)
    ) {
      return $.model;
    }
    const step = ($.props.value === undefined ? $.evolve({ value: m.value }) : $).emit(
      SelectEvent.Changed({ value: m.value }),
    );
    if (m._tag === 'PickAndClose') {
      return ($.props.open === undefined ? step.evolve({ open: false }) : step).emit(
        SelectEvent.Open({ open: false }),
      );
    }
    return step;
  },
};
export function selectBindings<M, P, C>(options: CompoundSelectOptions<M, P, C>) {
  const { key, view: _view, onOpenChange, onValueChange, ...props } = options;
  return {
    key,
    props,
    onEmit: {
      Open: ({ open }: { open: boolean }) => onOpenChange?.(open),
      Changed: ({ value }: { value: string }) => onValueChange?.(value),
    },
  };
}
export const selectChevron = [['path', { d: 'm6 9 6 6 6-6' }]] as const;
export const selectCheck = [['path', { d: 'm5 12 4 4 10-10' }]] as const;
