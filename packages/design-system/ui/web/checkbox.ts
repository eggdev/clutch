import {
  checkOptions,
  checkSpec,
  checkState,
  checkValue,
  CheckMessage,
} from '@repo/design-system/ui/checkbox-state';
import type { CheckboxOptions } from '@repo/design-system/ui/choice-options';
import { checks } from '@repo/design-system/ui/styles/checkbox';
import { CheckboxInput } from '@repo/design-system/ui/web/internal/checkbox-input';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

export const CheckControl = Html.component(checkSpec).make({
  ...checkState,
  view: (h, model) => {
    const { props } = h;
    const value = checkValue(props, model.checked);
    const checked = value === true;
    const mixed = value === 'indeterminate';
    const isSwitch = props.kind === 'switch';
    const booleanState = checked ? 'checked' : 'unchecked';
    const state = mixed ? 'indeterminate' : booleanState;
    const aria = checked ? 'true' : 'false';
    const disabled = props.disabled === true;
    const button = h.button
      .class(
        stylex.props(
          checks.base,
          isSwitch ? checks.track : checks.box,
          checked && checks.on,
          disabled && checks.disabled,
        ).className,
        props.className,
      )
      .attrs({
        ...props.attrs,
        id: props.id,
        type: 'button',
        role: props.kind,
        'aria-checked': mixed ? 'mixed' : aria,
        'aria-required': props.required ? 'true' : undefined,
        'data-state': state,
        'data-disabled': disabled ? '' : undefined,
        value: props.value ?? 'on',
      })
      .disabled(disabled)
      .on('click', CheckMessage.Changed({ checked: !checked }))
      .on(
        'keydown',
        ({ key }) => (!isSwitch && key === 'Enter' ? CheckMessage.PressedEnter() : undefined),
        { preventDefault: true },
      )
      .onMount(
        CheckboxInput({
          checked,
          mixed,
          disabled,
          required: props.required === true,
          name: props.name,
          value: props.value ?? 'on',
        }),
      )
      .children(
        isSwitch
          ? h.span
              .class(stylex.props(checks.thumb, checked && checks.thumbOn).className)
              .attr('data-state', state)
          : h.svg
              .attrs({
                width: '16',
                height: '16',
                viewBox: '0 0 14 14',
                fill: 'none',
                stroke: 'currentColor',
                'stroke-width': '2',
                'stroke-linecap': 'round',
                'stroke-linejoin': 'round',
                'aria-hidden': 'true',
              })
              .children(
                h.path.class(stylex.props(checks.path).className).attrs({
                  d: 'M2 6l4 4 6-6',
                  pathLength: '1',
                  'stroke-dasharray': '1',
                  'stroke-dashoffset': checked || mixed ? '0' : '1',
                  opacity: checked || mixed ? '1' : '0',
                }),
              ),
      );
    return props.label === undefined
      ? button
      : h.label
          .class(stylex.props(checks.row).className)
          .children(button, h.span.children(props.label));
  },
});

export function Checkbox<M>(h: Html.H<M>, options: CheckboxOptions<M>) {
  return CheckControl(h, checkOptions('checkbox', options));
}
