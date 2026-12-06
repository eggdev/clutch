import type { IxFloatingLabelOptions } from '@repo/design-system/ui/ix-floating-label-options';
import {
  deriveIxFloatingLabelState,
  ixFloatingLabelEvents,
  ixFloatingLabelMessage,
  ixFloatingLabelSpec,
} from '@repo/design-system/ui/ix-floating-label-state';
import { ixFloatingLabel } from '@repo/design-system/ui/styles/ix-floating-label';
import { ixInputsAWeb } from '@repo/design-system/ui/web/internal/ix-inputs-a.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const IxFloatingLabelControl = Html.component(ixFloatingLabelSpec).make({
  init: ($) => ({ text: $.props.defaultValue ?? '', focused: false }),
  update: {
    Typed: ($, { value }) => {
      const next = $.props.value === undefined ? $.evolve({ text: value }) : $;
      return next.emit(ixFloatingLabelEvents.Changed({ value }));
    },
    Focused: ($) => $.evolve({ focused: true }).emit(ixFloatingLabelEvents.Focused()),
    Blurred: ($) => $.evolve({ focused: false }).emit(ixFloatingLabelEvents.Blurred()),
  },
  parts: (p, model) => {
    const state = deriveIxFloatingLabelState(p.props, model);
    return {
      ...state,
      fieldId: p.id('field'),
      hintId: p.id('hint'),
      input: p.part('input', (input) =>
        input
          .on('input', ({ value }) => ixFloatingLabelMessage.Typed({ value }))
          .on('focus', () => ixFloatingLabelMessage.Focused())
          .on('blur', () => ixFloatingLabelMessage.Blurred()),
      ),
    };
  },
});

function boxToneStyle(invalid: boolean, focused: boolean) {
  if (invalid) {
    return ixFloatingLabel.boxInvalid;
  }
  return focused ? ixFloatingLabel.boxFocused : ixFloatingLabel.boxIdle;
}

function labelToneStyle(invalid: boolean, raised: boolean) {
  if (invalid) {
    return ixFloatingLabel.labelInvalid;
  }
  return raised ? ixFloatingLabel.labelRaised : ixFloatingLabel.labelResting;
}

export function IxFloatingLabel<M>(h: Html.H<M>, options: IxFloatingLabelOptions<M>) {
  const {
    label,
    hint,
    invalid = false,
    name,
    type = 'text',
    autoComplete,
    inputMode,
    maxLength,
    required = false,
    disabled = false,
    readOnly = false,
    className,
  } = options;

  const baseInputAttrs = {
    name,
    type,
    autocomplete: autoComplete,
    inputmode: inputMode,
    maxlength: maxLength === undefined ? undefined : String(maxLength),
    required: required ? '' : undefined,
    disabled: disabled ? '' : undefined,
    readonly: readOnly ? '' : undefined,
    'aria-required': required ? ('true' as const) : undefined,
    'aria-invalid': invalid ? ('true' as const) : undefined,
  };

  return IxFloatingLabelControl(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue }),
      disabled,
    },
    onEmit: {
      Changed: ({ value }) => options.onChange?.(value),
      Focused: () => options.onFocus?.(),
      Blurred: () => options.onBlur?.(),
    },
    view: (parts) => {
      const fieldId = options.id ?? parts.fieldId;
      const boxTone = boxToneStyle(invalid, parts.focused);
      const labelTone = labelToneStyle(invalid, parts.raised);

      return h.div.class(stylex.props(ixFloatingLabel.root).className, className).children(
        h.div.class(stylex.props(ixFloatingLabel.fieldWrap).className).children(
          h.div
            .attrs({ 'data-state': parts.raised ? 'raised' : 'resting' })
            .class(
              stylex.props(
                ixFloatingLabel.box,
                boxTone,
                disabled && ixFloatingLabel.disabled,
                ixInputsAWeb.fieldTransition,
              ).className,
            )
            .children(
              parts.input(
                h.input
                  .attrs({
                    ...baseInputAttrs,
                    id: fieldId,
                    'aria-describedby': hint ? parts.hintId : undefined,
                  })
                  .value(parts.text)
                  .class(stylex.props(ixFloatingLabel.input, ixInputsAWeb.inputBase).className),
              ),
            ),
          h.label
            .attrs({
              for: fieldId,
              'data-raised': parts.raised ? 'true' : 'false',
            })
            .class(
              stylex.props(
                ixFloatingLabel.label,
                labelTone,
                ixInputsAWeb.floatingLabel,
                parts.raised && ixInputsAWeb.floatingLabelRaised,
              ).className,
            )
            .children(
              label,
              required
                ? h.span
                    .attr('aria-hidden', 'true')
                    .class(stylex.props(ixFloatingLabel.requiredMark).className)
                    .children('*')
                : null,
            ),
        ),
        h.div.class(stylex.props(ixFloatingLabel.footer).className).children(
          h.p
            .attr('aria-hidden', 'true')
            .class(
              stylex.props(
                ixFloatingLabel.hint,
                invalid && ixFloatingLabel.hintInvalid,
                ixInputsAWeb.truncate,
              ).className,
            )
            .children(hint ?? ''),
          maxLength === undefined
            ? null
            : h.span
                .attr('aria-hidden', 'true')
                .class(stylex.props(ixFloatingLabel.counter, ixInputsAWeb.tabular).className)
                .children(`${parts.length} / ${maxLength}`),
          hint
            ? h.span
                .id(parts.hintId)
                .class(stylex.props(ixInputsAWeb.srOnly).className)
                .children(hint)
            : null,
        ),
      );
    },
  });
}
