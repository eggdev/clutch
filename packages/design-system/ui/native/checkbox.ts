import { Pressable, Switch as NativeSwitch } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  checkOptions,
  checkSpec,
  checkState,
  checkValue,
  CheckMessage,
} from '@repo/design-system/ui/checkbox-state';
import type { CheckboxOptions } from '@repo/design-system/ui/choice-options';
import { Icon } from '@repo/design-system/ui/native/icon';
import { checks } from '@repo/design-system/ui/native/styles/checkbox';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export const CheckControl = Native.component({ ...checkSpec, reads: nativeThemeReads }).make({
  ...checkState,
  view: (h, model) => {
    const { props } = h;
    const value = checkValue(props, model.checked);
    const checked = value === true;
    const mixed = value === 'indeterminate';
    const disabled = props.disabled === true;
    const colors = h.reads.theme;
    const styles = checks(colors);
    const label = props.attrs?.['aria-label'] ?? props.label;
    const id = props.id ?? props.attrs?.['id'];
    const description = props.attrs?.['aria-description'];
    const labelNode =
      props.label === undefined ? null : h.text.style(styles.row.text).children(props.label);
    if (props.kind === 'switch') {
      const control = NativeSwitch(h, {
        props: {
          checked,
          disabled,
          trackColor: { false: colors.press, true: colors.accent },
          thumbColor: colors.bg,
          iosBackgroundColor: colors.press,
        },
        onToggle: ({ checked: next }) => CheckMessage.Changed({ checked: next }),
      })
        .prop('nativeID', id)
        .prop('accessibilityLabel', label)
        .prop('accessibilityHint', description);
      return labelNode === null
        ? control
        : h.view.style(styles.row.view).children(
            control,
            Pressable(h, {
              props: { disabled },
              onPress: CheckMessage.Changed({ checked: !checked }),
            })
              .prop('accessible', false)
              .children(labelNode),
          );
    }
    return Pressable(h, {
      props: { disabled, pressedStyle: { transform: [{ scale: 0.95 }] } },
      onPress: CheckMessage.Changed({ checked: !checked }),
    })
      .prop('accessible', true)
      .prop('accessibilityRole', 'checkbox')
      .prop('accessibilityLabel', label)
      .prop('accessibilityHint', description)
      .prop('nativeID', id)
      .prop('accessibilityState', { checked: mixed ? 'mixed' : checked, disabled })
      .prop('hitSlop', { top: 8, right: 8, bottom: 8, left: 8 })
      .style(styles.row.view)
      .children(
        h.view
          .style({
            ...styles.base.view,
            ...styles.box.view,
            ...(checked && styles.on.view),
            ...(disabled && styles.disabled.view),
          })
          .children(
            checked || mixed
              ? Icon(h, {
                  size: 16,
                  strokeWidth: 24 / 7,
                  icon: [['path', { d: 'M3.43 10.29l6.86 6.86 10.29-10.29' }]],
                  color: checked ? colors.onAccent : colors.fg,
                })
              : null,
          ),
        labelNode,
      );
  },
});

export function Checkbox<M>(h: ThemedH<M>, options: CheckboxOptions<M>) {
  return CheckControl(h, checkOptions('checkbox', options));
}
