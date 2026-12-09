import {
  multiSelectBindings,
  multiSelectMessage,
  multiSelectSpec,
  multiSelectState,
} from '@repo/design-system/ui/multi-select-state';
import type { MultiSelectOptions } from '@repo/design-system/ui/select-options';
import { selectInput as s } from '@repo/design-system/ui/styles/select-input';
import { Icon } from '@repo/design-system/ui/web/icon';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown, X } from 'lucide';

const dismiss = Mount.makeStream('MultiSelectDismiss', { args: {} }, (root: unknown) =>
  Stream.callback<typeof multiSelectMessage.Type>((queue) =>
    Effect.gen(function* () {
      if (!(root instanceof HTMLElement)) {
        return;
      }
      const trigger = root.querySelector<HTMLButtonElement>('[role="combobox"]');
      const outside = (e: Event) => {
        if (e.target instanceof Node && !root.contains(e.target)) {
          Queue.offerUnsafe(queue, multiSelectMessage.Close());
        }
      };
      const key = (e: KeyboardEvent) => {
        const list = root.querySelector('[role="listbox"]');
        if (list && e.key === 'Escape') {
          e.preventDefault();
          Queue.offerUnsafe(queue, multiSelectMessage.Close());
          trigger?.focus();
          return;
        }
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
          return;
        }
        if (e.target !== trigger && !(e.target instanceof Node && list?.contains(e.target))) {
          return;
        }
        e.preventDefault();
        if (!list) {
          trigger?.click();
        }
        requestAnimationFrame(() => {
          const choices = [...root.querySelectorAll<HTMLButtonElement>('[role="option"]:enabled')];
          const n = choices.length;
          if (!n) {
            return;
          }
          const focus = root.querySelector<HTMLButtonElement>('[role=option]:focus');
          const i = focus ? choices.indexOf(focus) : -1;
          let next = i <= 0 ? n - 1 : i - 1;
          if (e.key === 'Home') {
            next = 0;
          }
          if (e.key === 'End') {
            next = n - 1;
          }
          if (e.key === 'ArrowDown') {
            next = (i + 1) % n;
          }
          choices[next]?.focus();
        });
      };
      const doc = root.ownerDocument;
      yield* Effect.acquireRelease(
        Effect.sync(() => {
          doc.addEventListener('pointerdown', outside);
          doc.addEventListener('focusin', outside);
          root.addEventListener('keydown', key);
        }),
        () =>
          Effect.sync(() => {
            doc.removeEventListener('pointerdown', outside);
            doc.removeEventListener('focusin', outside);
            root.removeEventListener('keydown', key);
          }),
      );
    }),
  ),
);

const Control = Html.component(multiSelectSpec).make({
  ...multiSelectState,
  view: (h, model) => {
    const { options, value, placeholder, disabled, className } = h.props;
    const listId = h.id('options');
    const triggerId = h.id('trigger');
    const selected = options.filter((o) => value.includes(o.value));
    const chips = selected.length
      ? selected.map((o) =>
          h.span
            .key(o.value)
            .class(stylex.props(s.chip).className)
            .children(
              h.label
                .attr('for', triggerId)
                .class(stylex.props(s.multiLabel).className)
                .children(o.label),
              !disabled &&
                h.button
                  .attrs({ type: 'button', 'aria-label': `Remove ${o.label}` })
                  .class(stylex.props(s.chipButton).className)
                  .on('click', multiSelectMessage.Remove({ value: o.value }))
                  .children(Icon(h, { icon: X, size: 12, className: 'lucide-x' })),
            ),
        )
      : h.label
          .attr('for', triggerId)
          .class(stylex.props(s.muted, s.multiLabel).className)
          .children(placeholder);
    return h.div
      .class(stylex.props(s.wrapper).className, className)
      .onMount(dismiss({}))
      .children(
        h.div
          .class(
            stylex.props(
              s.trigger,
              s.multi,
              model.open && s.multiOpen,
              disabled && s.nativeDisabled,
            ).className,
          )
          .children(
            h.button
              .attrs({
                id: triggerId,
                type: 'button',
                role: 'combobox',
                'aria-label': placeholder,
                'aria-expanded': model.open ? 'true' : 'false',
                'aria-controls': listId,
                'aria-haspopup': 'listbox',
              })
              .disabled(disabled)
              .class(stylex.props(s.multiTrigger).className)
              .on('click', multiSelectMessage[model.open ? 'Close' : 'Open']()),
            h.span.class(stylex.props(s.chipList, s.multiContents).className).children(chips),
            h.span
              .class(stylex.props(s.multiContents, model.open && s.chevronUp).className)
              .children(Icon(h, { icon: ChevronDown, size: 16 })),
          ),
        model.open &&
          h.div
            .class(stylex.props(s.multiMenu).className)
            .attrs({
              id: listId,
              role: 'listbox',
              'aria-label': placeholder,
              'aria-multiselectable': 'true',
            })
            .children(
              options.map((o) => {
                const checked = value.includes(o.value);
                return h.button
                  .key(o.value)
                  .attrs({
                    type: 'button',
                    role: 'option',
                    'aria-selected': checked ? 'true' : 'false',
                  })
                  .disabled(disabled || !!o.disabled)
                  .class(
                    stylex.props(s.item, s.multiItem, !checked && s.muted, o.disabled && s.dim)
                      .className,
                  )
                  .on('click', multiSelectMessage.Toggle({ value: o.value }))
                  .children(
                    h.span
                      .class(stylex.props(s.markBox, checked && s.marked).className)
                      .children(checked && Icon(h, { icon: Check, size: 12 })),
                    o.label,
                  );
              }),
            ),
      );
  },
});

export function MultiSelect<M>(h: Html.H<M>, options: MultiSelectOptions<M>) {
  return Control(h, multiSelectBindings(options));
}
