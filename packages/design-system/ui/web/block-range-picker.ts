import type { BlockRangePickerOptions } from '@repo/design-system/ui/block-range-picker-options';
import { toggleProps } from '@repo/design-system/ui/choice-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import {
  ChoiceControl,
  choiceNavigation,
} from '@repo/design-system/ui/web/internal/choice-control';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false>) =>
  stylex.props(...styles).className;

/** Pill buttons in one radio group: the chosen pill slides between options. */
export function blockRangePicker<M>(h: Html.H<M>, options: BlockRangePickerOptions<M>) {
  return ChoiceControl(h, {
    key: options.key,
    props: toggleProps({ type: 'single', value: options.value }),
    onEmit: {
      Changed: ({ values }) => {
        const [value = ''] = values;
        return value === '' ? undefined : options.onChange(value);
      },
    },
    view: (p) =>
      h.div
        .class(css(blockChrome.picker))
        .attrs({
          role: 'radiogroup',
          'aria-label': options.label,
          'data-choice-group': '',
          tabindex: '0',
        })
        .onMount(choiceNavigation({ mode: 'single' }))
        .children(
          options.options.map((option) => {
            const checked = p.values.includes(option.value);
            return p
              .button(h.button, option.value, false)
              .key(option.value)
              .class(
                css(
                  blockChrome.pickerItem,
                  checked && blockChrome.pickerItemOn,
                  blockChromeWeb.interactive,
                ),
              )
              .attrs({
                type: 'button',
                role: 'radio',
                'aria-checked': checked ? 'true' : 'false',
                'data-choice-item': '',
                'data-state': checked ? 'on' : 'off',
                tabindex: '-1',
              })
              .children(
                h.span
                  .attr('aria-hidden', 'true')
                  .attr('data-choice-indicator', '')
                  .class(
                    css(blockChrome.pickerIndicator, checked && blockChrome.pickerIndicatorOn),
                  ),
                h.span
                  .class(
                    css(
                      blockChrome.pickerLabel,
                      checked && blockChrome.pickerLabelOn,
                      blockChromeWeb.relative,
                      blockChromeWeb.nowrap,
                    ),
                  )
                  .children(option.label),
              );
          }),
        ),
  });
}
