import { Button as UiButton, Input } from '@effect/ui-kit';
import type { Html } from '@effect/ui/html';

export function Button<M>(
  h: Html.H<M>,
  options: {
    readonly onPress: M;
    readonly disabled?: boolean;
    readonly primary?: boolean;
    readonly small?: boolean;
  },
) {
  return UiButton(h, {
    onPress: options.onPress,
    props: { disabled: options.disabled, focusableWhenDisabled: true },
  }).class(
    'shrink-0 inline-flex items-center justify-center rounded-control font-sans text-label font-semibold outline-none transition-control focus-visible:shadow-focus disabled:opacity-50 aria-disabled:opacity-50',
    options.small ? 'h-9 px-3 pointer-coarse:h-control' : 'h-control px-4',
    options.primary
      ? 'bg-accent text-on-accent hover:bg-accent-hover active:bg-accent-hover'
      : 'border border-line bg-surface text-fg hover:bg-hover active:bg-press',
  );
}

export function TextField<M>(
  h: Html.H<M>,
  options: {
    readonly label: string;
    readonly value: string;
    readonly onUpdate: (value: string) => M;
    readonly maxLength?: number;
  },
) {
  return Input(h, {
    props: { value: options.value },
    onUpdate: ({ value }) => options.onUpdate(value),
  })
    .attr('value', options.value)
    .attr('aria-label', options.label)
    .attr('placeholder', options.label)
    .attr('maxlength', String(options.maxLength ?? 200))
    .class(
      'min-w-0 h-control w-full flex-1 rounded-control bg-transparent font-sans text-body text-fg placeholder:text-fg-muted outline-none focus-visible:shadow-focus',
    );
}

export const Screen = <M>(h: Html.H<M>) =>
  h.main.class('mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-6');
export const List = <M>(h: Html.H<M>) =>
  h.ul.class('overflow-hidden rounded-surface border border-line bg-surface shadow-raised');
export const ListItem = <M>(h: Html.H<M>) =>
  h.li.class('flex min-h-row items-center gap-3 border-t border-line px-4 first:border-t-0');
export const ListHeader = <M>(h: Html.H<M>) =>
  h.div.class('flex min-h-control items-center justify-between gap-2 px-4');
export const Text = <M>(h: Html.H<M>) => h.p.class('font-sans text-body text-fg');
export const ListNote = <M>(h: Html.H<M>) => h.p.class('px-4 font-sans text-label text-fg-muted');
