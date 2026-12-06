import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

export const comboboxMessage = UiSchema.TaggedEnum({
  Open: {},
  Close: {},
  Query: { value: Schema.String },
  Pick: { value: Schema.String },
});
const changed = UiSchema.TaggedEnum({ Changed: { value: Schema.String } });
export const comboboxSpec = {
  name: 'DesignSystemCombobox',
  props: Schema.Struct({
    options: Schema.Array(Schema.Struct({ value: Schema.String, label: Schema.String })),
    placeholder: Schema.String,
    searchPlaceholder: Schema.String,
    emptyText: Schema.String,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({ open: Schema.Boolean, query: Schema.String, value: Schema.String }),
  message: comboboxMessage,
  events: changed,
} as const;
export const comboboxState = {
  init: () => ({ open: false, query: '', value: '' }),
  update: (
    $: Component.Update<
      typeof comboboxSpec.model.Type,
      typeof comboboxMessage.Type,
      typeof changed.Type,
      typeof comboboxSpec.props.Type
    >,
    m: typeof comboboxMessage.Type,
  ) => {
    if (m._tag === 'Open') {
      return $.evolve({ open: true, query: '' });
    }
    if (m._tag === 'Close') {
      return $.evolve({ open: false, query: '' });
    }
    if (m._tag === 'Query') {
      return $.evolve({ query: m.value });
    }
    if (!$.props.options.some((o) => o.value === m.value)) {
      return $.model;
    }
    const value = $.model.value === m.value ? '' : m.value;
    return $.emit(changed.Changed({ value })).evolve({ value, open: false, query: '' });
  },
};
