import {
  ClipboardWriter,
  CopyMessage,
  copySubscriptions,
  writeClipboard,
} from '@repo/design-system/ui/copy-state';
import { Schema } from 'effect';
import { Component } from 'effect/ui';

/** How long "Copied" stays on the button. */
const COPIED_MS = 1800;

export const apiKeyCopySpec = {
  name: 'DesignSystemBlockApiKeysCopy',
  props: Schema.Struct({
    value: Schema.String,
    /** The accessible name: `Copy secret`. */
    label: Schema.String,
    writeText: Schema.optional(ClipboardWriter),
  }),
  model: Schema.Struct({
    state: Schema.Literals(['idle', 'copied', 'failed']),
    generation: Schema.Number,
  }),
  message: CopyMessage,
} as const;

const definition = Component.define(apiKeyCopySpec);

type Model = typeof apiKeyCopySpec.model.Type;

type Update = Component.Update<
  typeof apiKeyCopySpec.model.Type,
  typeof CopyMessage.Type,
  never,
  typeof apiKeyCopySpec.props.Type
>;
const update = definition.update({
  Pressed: ($) =>
    $.run(writeClipboard.make({ value: $.props.value, writeText: $.props.writeText })),
  Copied: ($) => $.evolve({ state: 'copied' as const, generation: $.model.generation + 1 }),
  Failed: ($) => $.evolve({ state: 'failed' as const, generation: $.model.generation + 1 }),
  Reset: ($, { generation }) =>
    generation === $.model.generation ? $.evolve({ state: 'idle' as const }) : $.model,
});

export const apiKeyCopyState = {
  init: definition.init(() => ({ state: 'idle' as const, generation: 0 })),
  update: ($: Update, message: typeof CopyMessage.Type) => update($, message),
  /** The reset comes one beat after the copy, and a newer copy cancels the old one. */
  subscriptions: ({ model }: { readonly model: Model }) =>
    copySubscriptions({ copied: model.state !== 'idle', generation: model.generation }, COPIED_MS),
};

/** What the button says, and what a screen reader says for it. */
export function apiKeyCopyView(model: Model, label: string) {
  const copied = model.state === 'copied';
  const failed = model.state === 'failed';
  let word = 'Copy';
  if (copied) {
    word = 'Copied';
  } else if (failed) {
    word = 'Copy failed';
  }
  let name = label;
  if (copied) {
    name = `Copied: ${label}`;
  } else if (failed) {
    name = `Copy failed: ${label}`;
  }
  return { copied, failed, word, name, status: copied || failed ? word : '' };
}
