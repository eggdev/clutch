import type { InputCopyOptions } from '@repo/design-system/ui/clipboard-options';
import { copy } from '@repo/design-system/ui/styles/copy.stylex';
import { CopyButton } from '@repo/design-system/ui/web/copy-button';
import { Input } from '@repo/design-system/ui/web/input';
import * as stylex from '@stylexjs/stylex';
import { Effect } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { Html } from 'effect/ui/html';

const SelectOnFocus = Mount.make('InputCopySelectOnFocus', { args: {} }, (node: unknown) =>
  Effect.gen(function* () {
    if (!(node instanceof HTMLInputElement)) {
      return Component.noop;
    }
    const onFocus = () => node.select();
    yield* Effect.acquireRelease(
      Effect.sync(() => node.addEventListener('focus', onFocus)),
      () => Effect.sync(() => node.removeEventListener('focus', onFocus)),
    );
    return yield* Effect.never;
  }).pipe(Effect.scoped),
);

export function InputCopy<M>(h: Html.H<M>, options: InputCopyOptions) {
  const id = options.id ?? `input-copy-${options.key}`;
  let input = Input(h, { disabled: options.disabled })
    .attrs({
      id,
      type: 'text',
      value: options.value,
      readonly: '',
      'aria-label': options.label ?? 'Copyable value',
    })
    .class(stylex.props(copy.input).className)
    .onMount(SelectOnFocus({}));
  for (const [name, value] of Object.entries(options.attrs ?? {})) {
    input = input.attr(name, value);
  }
  return h.div.class(stylex.props(copy.root).className, options.className).children(
    options.label &&
      h.label.attr('for', id).class(stylex.props(copy.label).className).children(options.label),
    h.div.class(stylex.props(copy.field).className).children(
      input,
      CopyButton(h, {
        key: `${options.key}-copy`,
        value: options.value,
        timeout: options.copiedTimeoutMs ?? 1800,
        ...(options.disabled === undefined ? {} : { disabled: options.disabled }),
        label: 'Copy to clipboard',
        ...(options.writeText && { writeText: options.writeText }),
        ...(stylex.props(copy.copyInside).className
          ? { className: stylex.props(copy.copyInside).className }
          : {}),
      }),
    ),
  );
}
