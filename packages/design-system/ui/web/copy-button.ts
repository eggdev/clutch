import type { CopyButtonOptions } from '@repo/design-system/ui/clipboard-options';
import {
  ClipboardWriter,
  writeClipboard,
  CopyMessage,
  CopyModel,
  copySubscriptions,
} from '@repo/design-system/ui/copy-state';
import { copy } from '@repo/design-system/ui/styles/copy.stylex';
import { Icon } from '@repo/design-system/ui/web/icon';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check, Copy } from 'lucide';

const writeWebClipboard = (value: string) => navigator.clipboard.writeText(value);
const CopyEvents = UiSchema.TaggedEnum({ Clicked: {} });
const Control = Html.component({
  name: 'CopyButton',
  props: Schema.Struct({
    value: Schema.String,
    timeout: Schema.Number,
    disabled: Schema.Boolean,
    label: Schema.String,
    writeText: ClipboardWriter,
    className: Schema.optional(Schema.String),
    attrs: Schema.Record(Schema.String, Schema.String),
  }),
  model: CopyModel,
  message: CopyMessage,
  events: CopyEvents,
}).make({
  init: () => ({ copied: false, generation: 0 }),
  update: {
    Pressed: ($) =>
      $.props.disabled
        ? $.model
        : $.emit(CopyEvents.Clicked()).run(
            writeClipboard.make({ value: $.props.value, writeText: $.props.writeText }),
          ),
    Copied: ($) => $.evolve({ copied: true, generation: $.model.generation + 1 }),
    Failed: ($) => $.model,
    Reset: ($, { generation }) =>
      generation === $.model.generation ? $.evolve({ copied: false }) : $.model,
  },
  subscriptions: ({ model, props }) => copySubscriptions(model, props.timeout),
  view: (h, model) => {
    let button = h.button
      .disabled(h.props.disabled)
      .attr('type', 'button')
      .attr('aria-label', model.copied ? 'Copied' : h.props.label)
      .class(stylex.props(copy.button).className, h.props.className)
      .on('click', CopyMessage.Pressed());
    for (const [name, value] of Object.entries(h.props.attrs)) {
      button = button.attr(name, value);
    }
    return button.children(
      Icon(h, { icon: model.copied ? Check : Copy, size: 14 }),
      h.span
        .class(stylex.props(a11y.hidden).className)
        .children(model.copied ? 'Copied' : 'Copy to clipboard'),
    );
  },
});
export const CopyButton = <M>(h: Html.H<M>, options: CopyButtonOptions<M>) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      value: options.value,
      timeout: options.timeout ?? 2000,
      disabled: options.disabled ?? false,
      label: options.label ?? 'Copy to clipboard',
      writeText: options.writeText ?? writeWebClipboard,
      attrs: options.attrs ?? {},
      ...(options.className ? { className: options.className } : {}),
    },
    onEmit: { Clicked: () => options.onClick?.() },
  });
