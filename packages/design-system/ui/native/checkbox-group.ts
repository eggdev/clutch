import { Pressable } from '@effect/ui-native/kit';
import { checkboxContent, checkboxSelection } from '@repo/design-system/ui/checkbox-group';
import type { CheckboxGroupOptions } from '@repo/design-system/ui/choice-options';
import { Icon } from '@repo/design-system/ui/native/icon';
import { groupCaption } from '@repo/design-system/ui/native/internal/group-caption';
import { checks } from '@repo/design-system/ui/native/styles/checkbox';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function CheckboxGroup<M, R = never>(h: ThemedH<M>, options: CheckboxGroupOptions<M, R>) {
  const styles = checks(h.reads.theme);
  const horizontal = options.orientation === 'horizontal';
  const caption = groupCaption(h, options.key, options);
  const group = h.view
    .key(options.key)
    .prop('accessibilityRole', 'list')
    .prop('accessibilityLabel', options.label ?? options.attrs?.['aria-label'])
    .prop('accessibilityHint', options.description)
    .style({ ...styles.group.view, ...(horizontal && styles.horizontal.view) })
    .children(
      options.options.map((option, i) => {
        const checked = options.value.includes(option.value);
        const disabled = option.disabled === true;
        const description = checkboxContent(option.description);
        return Pressable(h, {
          props: { disabled },
          onPress: () => checkboxSelection(options, option),
        })
          .key(option.value)
          .prop('accessible', true)
          .prop('accessibilityRole', 'checkbox')
          .prop('accessibilityLabel', typeof option.label === 'string' ? option.label : undefined)
          .prop(
            'accessibilityHint',
            typeof option.description === 'string' ? option.description : undefined,
          )
          .prop('accessibilityState', { checked, disabled })
          .style({
            ...styles.option.view,
            ...(checked && styles.selected.view),
            ...(i > 0 && (horizontal ? styles.dividerLeft.view : styles.dividerTop.view)),
            ...(disabled && styles.disabled.view),
          })
          .children(
            h.view.style({ ...styles.square.view, ...(checked && styles.squareOn.view) }).children(
              checked
                ? Icon(h, {
                    size: 10,
                    strokeWidth: 4,
                    color: h.reads.theme.bg,
                    icon: [['path', { d: 'M5 13 L10 18 L19 7' }]],
                  })
                : null,
            ),
            h.view.style(styles.copy.view).children(
              h.text
                .style({ ...styles.label.text, ...(disabled && styles.disabled.text) })
                .children(checkboxContent(option.label)),
              description.length
                ? h.text
                    .style({
                      ...styles.description.text,
                      ...(disabled && styles.disabledText.text),
                    })
                    .children(description)
                : null,
            ),
          );
      }),
    );
  return caption.wrap(group);
}
