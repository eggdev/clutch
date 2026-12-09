import { Pressable } from '@effect/ui-native/kit';
import { buttonFace, buttonLook } from '@repo/design-system/ui/button-face';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Spinner } from '@repo/design-system/ui/native/spinner';
import { button } from '@repo/design-system/ui/native/styles/button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { buttonParts } from '@repo/design-system/ui/options';
import type { ButtonOptions } from '@repo/design-system/ui/options';
import { Check, CircleAlert } from 'lucide';

const results = { success: Check, error: CircleAlert } as const;

type Target<M> = ReturnType<ThemedH<M>['view']['style']>;
export function Button<M>(h: ThemedH<M>, options: ButtonOptions<M, Target<M>> = {}) {
  const { variant, size } = buttonParts(options);
  const styles = button(h.reads.theme);
  const disabled = options.loading === true || options.disabled === true;
  const look = buttonLook(options, variant);
  const { failed } = look;
  const compact = options.small === true || size === 'sm' || size === 'iconSmall';
  const target = options.element ?? h.view;
  const baseControl = (
    disabled
      ? target
      : Pressable(h, {
          element: target,
          onPress: options.onPress,
          props: { pressedStyle: { opacity: 0.95 } },
        })
  )
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', options.accessibleName ?? buttonFace(options).label)
    .prop('accessibilityLiveRegion', buttonFace(options).live ? 'polite' : undefined)
    .style({
      ...styles.base.view,
      ...styles[variant].view,
      ...styles[size].view,
      ...(look.disabled && styles.disabled.view),
      ...(look.bare && styles.disabledBare.view),
      ...(failed && styles.errorBorder.view),
    })
    .prop('accessibilityState', { disabled, busy: options.loading === true });
  const control = compact
    ? baseControl.prop('hitSlop', { top: 8, bottom: 8, left: 8, right: 8 })
    : baseControl;
  const textStyle = {
    ...styles.base.text,
    ...styles[variant].text,
    ...styles[size].text,
    ...(look.disabled && styles.disabled.text),
  };
  const face = buttonFace(options);
  const icon = face.lead === 'icon' ? options.icon : face.lead !== 'spinner' && results[face.lead];
  const lead =
    face.lead === 'spinner'
      ? Spinner(h, { size: 'sm' })
      : icon &&
        Icon(h, { icon, size: 16, color: failed ? h.reads.theme.errorFg : textStyle.color });
  const label = h.text.style(textStyle).forward((text) => control.children(lead, text));
  return face.label === undefined ? label : label.children(face.label);
}
