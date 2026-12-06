import {
  comboboxMessage,
  comboboxSpec,
  comboboxState,
} from '@repo/design-system/ui/combobox-state';
import type { ComboboxDemoOptions, ComboboxOptions } from '@repo/design-system/ui/select-options';
import { combobox as styles } from '@repo/design-system/ui/styles/combobox';
import { selectInput } from '@repo/design-system/ui/styles/select-input';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import * as stylex from '@stylexjs/stylex';
import { constUndefined } from 'effect/Function';
import { Html } from 'effect/ui/html';
import { Popover } from 'effect/ui/kit';
import { Check, ChevronsUpDown, Search } from 'lucide';

const Control = Html.component(comboboxSpec).make({
  ...comboboxState,
  view: (h, model) => {
    const { options, placeholder, searchPlaceholder, emptyText, className } = h.props;
    const matches = options.filter((o) =>
      o.label.toLowerCase().includes(model.query.toLowerCase()),
    );
    const listId = h.id('options');
    return Popover(h, {
      props: {
        open: model.open,
        side: 'bottom',
        align: 'center',
        sideOffset: 4,
        initialFocus: true,
        finalFocus: true,
      },
      onEmit: {
        RequestedOpen: () => comboboxMessage.Open(),
        RequestedClose: () => comboboxMessage.Close(),
        Settled: constUndefined,
      },
      view: (p) =>
        h.div.class(stylex.props(selectInput.scope).className).children(
          p
            .trigger({ element: Button(h, { variant: 'outline' }) })
            .class(stylex.props(styles.trigger).className, className)
            .attrs({
              role: 'combobox',
              'aria-label': options.find((o) => o.value === model.value)?.label ?? placeholder,
              'aria-haspopup': 'dialog',
              'aria-expanded': model.open ? 'true' : 'false',
            })
            .children(
              options.find((o) => o.value === model.value)?.label ?? placeholder,
              h.span
                .class(stylex.props(selectInput.chevron).className)
                .children(Icon(h, { icon: ChevronsUpDown, size: 16 })),
            ),
          p.portal(h.div)?.children(
            p.positioner(h.div.class(stylex.props(styles.positioner).className)).children(
              p
                .popup(h.div.class(stylex.props(styles.box).className))
                .attr('aria-label', placeholder)
                .children(
                  h.div.class(stylex.props(styles.searchRow).className).children(
                    h.span
                      .class(stylex.props(styles.glyph).className)
                      .children(Icon(h, { icon: Search, size: 16 })),
                    p
                      .initialFocus(h.input)
                      .attrs({
                        role: 'combobox',
                        'aria-controls': listId,
                        'aria-expanded': 'true',
                        placeholder: searchPlaceholder,
                        'aria-label': searchPlaceholder,
                        autocomplete: 'off',
                        spellcheck: 'false',
                      })
                      .class(stylex.props(styles.search).className)
                      .value(model.query)
                      .on('input', ({ value }) => comboboxMessage.Query({ value })),
                  ),
                  h.div
                    .attrs({ role: 'listbox', id: listId, 'aria-label': placeholder })
                    .class(stylex.props(styles.group).className)
                    .children(
                      matches.map((o) =>
                        h.button
                          .key(o.value)
                          .attrs({
                            type: 'button',
                            role: 'option',
                            'aria-selected': model.value === o.value ? 'true' : 'false',
                          })
                          .class(stylex.props(styles.choice).className)
                          .on('click', comboboxMessage.Pick({ value: o.value }))
                          .children(
                            h.span
                              .class(
                                stylex.props(styles.check, model.value !== o.value && styles.hidden)
                                  .className,
                              )
                              .children(Icon(h, { icon: Check, size: 16 })),
                            o.label,
                          ),
                      ),
                    ),
                  matches.length === 0 &&
                    h.div
                      .attr('role', 'status')
                      .class(stylex.props(selectInput.empty).className)
                      .children(emptyText),
                ),
            ),
          ),
        ),
    });
  },
});
export function Combobox<M>(h: Html.H<M>, options: ComboboxOptions) {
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
export const ComboboxDemo = <M>(h: Html.H<M>, options: ComboboxDemoOptions = {}) =>
  Combobox(h, { ...options, options: frameworks });
