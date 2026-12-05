import type { RadioGroupOptions } from '@repo/design-system/ui/choice-options';
import { radioProps } from '@repo/design-system/ui/choice-state';
import { ChoiceControl } from '@repo/design-system/ui/native/internal/choice-control';
import type { ChoiceView } from '@repo/design-system/ui/native/internal/choice-control';
import { checks } from '@repo/design-system/ui/native/styles/checkbox';
import { choice } from '@repo/design-system/ui/native/styles/choice-group';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';

export function RadioGroup<M, R = never>(
  h: ThemedH<M>,
  options: RadioGroupOptions<
    M,
    ChoiceView<M>,
    ChoiceView<M>,
    Exclude<View.Content<M, R>, View.Text>
  >,
) {
  const styles = choice(h.reads.theme);
  const { row } = checks(h.reads.theme);
  return ChoiceControl(h, {
    key: options.key,
    props: radioProps(options),
    onEmit: {
      Changed: ({ values }) =>
        values[0] === undefined ? undefined : options.onValueChange?.(values[0]),
    },
    view: (p) =>
      options.view({
        value: p.values[0] ?? null,
        root: () =>
          h.view
            .prop('accessibilityRole', 'radiogroup')
            .prop('accessibilityLabel', options.attrs?.['aria-label'])
            .style(styles.radios.view),
        item: (value, opt = {}) => {
          const checked = p.values.includes(value);
          const disabled = opt.disabled === true || options.disabled === true;
          const press = p
            .button(h.view, value, disabled)
            .prop('accessibilityRole', 'radio')
            .prop('nativeID', opt.id)
            .prop('accessibilityLabel', opt.attrs?.['aria-label'] ?? opt.label)
            .prop('accessibilityHint', opt.attrs?.['aria-description'])
            .prop('accessibilityState', { checked, disabled })
            .prop('hitSlop', { top: 6, bottom: 6, left: 6, right: 6 });
          const dot = h.view.style({ ...styles.dot.view, ...(checked && styles.checked.view) });
          const circle = { ...styles.radio.view, ...(disabled && styles.disabled.view) };
          return opt.label === undefined
            ? press.style(circle).children(dot)
            : press
                .style(row.view)
                .children(
                  h.view.style(circle).children(dot),
                  h.text.style(row.text).children(opt.label),
                );
        },
      }),
  });
}
