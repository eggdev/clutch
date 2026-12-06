import { Modal, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  comboboxMessage,
  comboboxSpec,
  comboboxState,
} from '@repo/design-system/ui/combobox-state';
import { combobox as command } from '@repo/design-system/ui/native/styles/combobox';
import { selectInput as combobox } from '@repo/design-system/ui/native/styles/select-input';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ComboboxDemoOptions, ComboboxOptions } from '@repo/design-system/ui/select-options';

const Control = Native.component({ ...comboboxSpec, reads: nativeThemeReads }).make({
  ...comboboxState,
  view: (h, model) => {
    const { options, placeholder, searchPlaceholder, emptyText } = h.props;
    const s = combobox(h.reads.theme);
    const popup = command(h.reads.theme);
    const selected = options.find((o) => o.value === model.value)?.label;
    const filtered = options.filter((o) =>
      o.label.toLowerCase().includes(model.query.toLowerCase()),
    );
    return h.view.children(
      Pressable(h, { onPress: comboboxMessage[model.open ? 'Close' : 'Open']() })
        .prop('accessible', true)
        .prop('accessibilityRole', 'combobox')
        .prop('accessibilityLabel', selected ?? placeholder)
        .prop('accessibilityState', { expanded: model.open })
        .style({ ...s.trigger.view, ...s.combo.view })
        .children(
          h.text
            .style({ ...s.trigger.text, ...(selected ? {} : s.muted.text) })
            .children(selected ?? placeholder),
          h.text.style(s.chevron.view).children('⌄'),
        ),
      model.open &&
        h.view
          .forward((node) =>
            Modal(h, {
              onRequestClose: comboboxMessage.Close(),
              animationType: h.reads.theme.reducedMotion ? 'none' : 'fade',
              transparent: true,
            }).children(node),
          )
          .prop('accessibilityViewIsModal', true)
          .style(s.modalBackdrop.view)
          .children(
            Pressable(h, { onPress: comboboxMessage.Close() })
              .prop('accessible', false)
              .style(s.backdrop.view),
            h.view.style(s.popup.view).children(
              h.input
                .prop('placeholder', searchPlaceholder)
                .prop('placeholderTextColor', h.reads.theme.fgMuted)
                .prop('accessibilityLabel', searchPlaceholder)
                .style({ ...s.search.view, ...popup.search.text })
                .value(model.query)
                .on('input', ({ value }: { value: string }) => comboboxMessage.Query({ value })),
              h.scroll.style(s.list.view).children(
                filtered.length
                  ? filtered.map((o) =>
                      Pressable(h, { onPress: comboboxMessage.Pick({ value: o.value }) })
                        .key(o.value)
                        .prop('accessible', true)
                        .prop('accessibilityRole', 'button')
                        .prop('accessibilityLabel', o.label)
                        .prop('accessibilityState', { selected: o.value === model.value })
                        .style(s.item.view)
                        .children(
                          h.text
                            .style(s.item.text)
                            .children(o.value === model.value ? `✓  ${o.label}` : o.label),
                        ),
                    )
                  : h.text.style(s.empty.text).children(emptyText),
              ),
              Pressable(h, { onPress: comboboxMessage.Close() })
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', 'Cancel')
                .style(s.cancel.view)
                .children(h.text.style(s.cancel.text).children('Cancel')),
            ),
          ),
    );
  },
});
export function Combobox<M>(h: ThemedH<M>, options: ComboboxOptions) {
  return Control(h, {
    key: options.key,
    props: {
      options: options.options.map((x) => ({ ...x })),
      placeholder: options.placeholder ?? 'Select framework...',
      searchPlaceholder: options.searchPlaceholder ?? 'Search framework...',
      emptyText: options.emptyText ?? 'No framework found.',
      className: options.className,
    },
  });
}

export const frameworks = [
  { value: 'next.js', label: 'Next.js' },
  { value: 'sveltekit', label: 'SvelteKit' },
  { value: 'nuxt.js', label: 'Nuxt.js' },
  { value: 'remix', label: 'Remix' },
  { value: 'astro', label: 'Astro' },
] as const;
export const ComboboxDemo = <M>(h: ThemedH<M>, options: ComboboxDemoOptions = {}) =>
  Combobox(h, { ...options, options: frameworks });
