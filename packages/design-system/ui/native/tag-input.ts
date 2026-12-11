import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { TagInputOptions } from '@repo/design-system/ui/field-options';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeInput } from '@repo/design-system/ui/native/internal/specialty-input';
import { specialty } from '@repo/design-system/ui/native/styles/specialty-input';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { tagBindings, tagMessage, tagSpec, tagState } from '@repo/design-system/ui/specialty-input';
import { Effect, Option } from 'effect';
import { Command, Component, Renderer } from 'effect/ui';
import { X } from 'lucide';

const inputRef = Native.ref('TagInputEntry');
const focus = Command.make('TagInput.focus', {}, () =>
  Effect.gen(function* () {
    const found = yield* Renderer.Refs.use((refs) => refs.lookup(inputRef));
    if (Option.isSome(found)) {
      yield* Native.Host.useSync((host) => host.focus(found.value));
    }
    return Component.noop;
  }),
);

const Control = Native.component({ ...tagSpec, reads: nativeThemeReads }).make({
  init: tagState.init,
  update: {
    Focus: ($) => $.run(focus.make()),
    Typed: tagState.update,
    Add: tagState.update,
    Remove: tagState.update,
    RemoveLast: tagState.update,
  },
  view: (h, model) => {
    const { value, maxTags, placeholder, disabled, attrs } = h.props;
    const style = specialty(h.reads.theme);
    const editable = !disabled && (maxTags === undefined || value.length < maxTags);
    return Pressable(h, { props: { disabled: !editable }, onPress: tagMessage.Focus() })
      .prop('accessible', false)
      .style({ ...style.shell.view, ...style.tagBox.view, ...(disabled && style.disabled.view) })
      .children(
        value.map((tag) =>
          h.view
            .key(tag)
            .style(style.chip.view)
            .children(
              h.text.style(style.chip.text).children(tag),
              !disabled &&
                Pressable(h, { onPress: tagMessage.Remove({ tag }), props: { hitSlop: 5 } })
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', `Remove ${tag}`)
                  .children(icon(h, { icon: X, size: 12, color: h.reads.theme.accentText })),
            ),
        ),
        nativeInput(h, attrs)
          .ref(inputRef)
          .value(model.input)
          .prop('editable', editable)
          .prop('accessibilityState', { disabled: !editable })
          .prop('placeholder', value.length ? undefined : placeholder)
          .prop('placeholderTextColor', style.plain.placeholderTextColor)
          .prop('submitBehavior', 'submit')
          .prop('returnKeyType', 'done')
          .style({ ...style.plain.view, ...style.plain.text, ...style.tagEntry.view, padding: 0 })
          .on('input', ({ value: input }) =>
            input.endsWith(',')
              ? tagMessage.Add({ input: input.slice(0, -1) })
              : tagMessage.Typed({ input }),
          )
          .on('submit', ({ value: input }) => tagMessage.Add({ input }))
          .on('blur', tagMessage.Add({}))
          .on('keyPress', ({ key }) =>
            key === 'Backspace' && !model.input ? tagMessage.RemoveLast() : undefined,
          ),
      );
  },
});
export function tagInput<M>(h: ThemedH<M>, options: TagInputOptions<M> = {}) {
  return Control(h, tagBindings(options));
}
