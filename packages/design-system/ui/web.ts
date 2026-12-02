import type {
  AlertOptions,
  BadgeOptions,
  ButtonOptions,
  CardOptions,
  CheckboxOptions,
  DialogOptions,
  MenuOptions,
  SelectOptions,
  SpinnerOptions,
  SwitchOptions,
  TabsOptions,
  TextAreaOptions,
  TextFieldOptions,
} from '@repo/design-system/ui/options';
import {
  alertToneClass,
  badgeToneClass,
  buttonVariantClass,
  checkboxGlyph,
  webClasses,
} from '@repo/design-system/ui/web-styles';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import {
  Button as UiButton,
  Checkbox as UiCheckbox,
  Dialog as UiDialog,
  Input,
  Menu as UiMenu,
  Select as UiSelect,
  Switch as UiSwitch,
  Tabs as UiTabs,
} from 'effect/ui/kit';

function ignoreEvent(): undefined {
  // Kit events without a caller handler are ignored.
}

export function Button<M>(h: Html.H<M>, options: ButtonOptions<M>) {
  return UiButton(h, {
    onPress: options.onPress,
    props: { disabled: options.disabled, focusableWhenDisabled: true },
  })
    .class(
      webClasses.buttonBase,
      options.small ? 'h-9 px-3 pointer-coarse:h-control' : 'h-control px-4',
      buttonVariantClass(options),
    )
    .children(options.label);
}

export function TextField<M>(h: Html.H<M>, options: TextFieldOptions<M>) {
  return Input(h, {
    props: { value: options.value, disabled: options.disabled },
    onUpdate: ({ value }) => options.onUpdate(value),
  })
    .attr('type', options.kind ?? 'text')
    .attr('value', options.value)
    .attr('aria-label', options.label)
    .attr('placeholder', options.label)
    .attr('maxlength', String(options.maxLength ?? 200))
    .class(webClasses.textField);
}

export function TextArea<M>(h: Html.H<M>, options: TextAreaOptions<M>) {
  const field = h.textarea
    .value(options.value)
    .attr('aria-label', options.label)
    .attr('placeholder', options.placeholder ?? options.label)
    .attr('rows', String(options.rows ?? 4))
    .attr('maxlength', String(options.maxLength ?? 2000))
    .class(webClasses.textArea);
  return options.disabled
    ? field.attr('disabled', '')
    : field.on('input', ({ value }) => options.onUpdate(value));
}

export function Checkbox<M>(h: Html.H<M>, options: CheckboxOptions<M>) {
  return UiCheckbox(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      checked: options.checked,
      indeterminate: options.indeterminate,
      disabled: options.disabled,
      name: options.name,
    },
    onEmit: { Toggled: ({ checked }) => options.onToggle(checked) },
    view: (parts) =>
      h.label
        .class(webClasses.controlRow)
        .children(
          parts
            .root(
              h.button.class(
                webClasses.checkboxBox,
                parts.checked || parts.indeterminate
                  ? 'border-accent bg-accent text-on-accent'
                  : 'border-line-strong bg-surface text-fg',
              ),
            )
            .children(
              parts
                .indicator(h.span.class('text-caption font-semibold leading-none'))
                .children(checkboxGlyph(parts.checked, parts.indeterminate)),
            ),
          h.span.children(options.label),
        ),
  });
}

export function Switch<M>(h: Html.H<M>, options: SwitchOptions<M>) {
  return UiSwitch(h, {
    props: { checked: options.checked, disabled: options.disabled, name: options.name },
    onToggle: ({ checked }) => options.onToggle(checked),
    view: (parts) =>
      h.label
        .class(webClasses.controlRow)
        .children(
          parts
            .root(
              h.button.class(
                webClasses.switchTrack,
                parts.checked ? 'justify-end bg-accent' : 'justify-start bg-line-strong',
              ),
            )
            .children(parts.thumb(h.span.class(webClasses.switchThumb))),
          h.span.children(options.label),
        ),
  });
}

export function Select<M>(h: Html.H<M>, options: SelectOptions<M>) {
  return UiSelect(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      open: options.open,
      value: options.value,
      items: options.options,
      placeholder: options.placeholder ?? options.label,
      disabled: options.disabled,
    },
    onEmit: {
      Picked: ({ value }) => (typeof value === 'string' ? options.onSelect(value) : ignoreEvent()),
      RequestedOpen: () => options.onOpenChange(true),
      RequestedClose: () => options.onOpenChange(false),
      Settled: ignoreEvent,
    },
    view: (parts) =>
      h.div.class('flex flex-col gap-1').children(
        parts
          .label(h.div.class('font-sans text-label font-medium text-fg'))
          .children(options.label),
        parts
          .trigger(h.button.class(webClasses.selectTrigger))
          .children(
            parts.value(h.span.class('truncate')),
            parts.icon(h.span.class('text-caption text-fg-muted')).children('▾'),
          ),
        parts.mounted
          ? parts.positioner(h.div.class('z-50 min-w-full')).children(
              parts.popup(h.div.class(webClasses.popupSurface)).children(
                parts.list(h.div.class('flex flex-col gap-0.5')).children(
                  ...options.options.map((item) =>
                    parts
                      .item({
                        element: h.div
                          .key(item.value)
                          .class(
                            webClasses.selectItem,
                            parts.selected === item.value ? 'bg-hover font-medium' : '',
                            item.disabled ? 'opacity-50' : '',
                          ),
                        value: item.value,
                      })
                      .children(
                        parts.itemText(h.div).children(item.label),
                        parts
                          .itemIndicator({
                            element: h.span.class('text-caption text-accent'),
                            value: item.value,
                          })
                          ?.children('✓'),
                      ),
                  ),
                ),
              ),
            )
          : false,
      ),
  });
}

export function Dialog<M, R = never>(h: Html.H<M>, options: DialogOptions<M, View.Content<M, R>>) {
  return UiDialog(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: { open: options.open },
    onEmit: {
      RequestedClose: () => options.onClose,
      RequestedOpen: ignoreEvent,
      Settled: ignoreEvent,
    },
    view: (parts) =>
      h.div.children(
        parts.portal(h.div.class('fixed inset-0 z-50'))?.children(
          parts.backdrop(h.div.class('fixed inset-0 bg-scrim')),
          parts
            .viewport(h.div.class('fixed inset-0 flex items-center justify-center p-4'))
            .children(
              parts.popup(h.div.class(webClasses.dialogPopup)).children(
                parts
                  .title(h.h2.class('font-sans text-title font-semibold tracking-tight text-fg'))
                  .children(options.title),
                options.description === undefined
                  ? false
                  : parts
                      .description(h.p.class('font-sans text-body text-fg-muted'))
                      .children(options.description),
                options.content,
                h.div.class('flex items-center justify-end gap-2').children(
                  parts
                    .close(h.button.class(webClasses.dialogClose))
                    .children(options.closeLabel ?? 'Close'),
                  options.confirmLabel !== undefined && options.onConfirm !== undefined
                    ? Button(h, {
                        label: options.confirmLabel,
                        onPress: options.onConfirm,
                        variant: options.destructive ? 'danger' : 'primary',
                      })
                    : false,
                ),
              ),
            ),
        ),
      ),
  });
}

export function Tabs<M, R = never>(h: Html.H<M>, options: TabsOptions<M, View.Content<M, R>>) {
  return UiTabs(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      value: options.value,
      tabs: options.tabs.map(({ value, disabled }) => ({
        value,
        ...(disabled === undefined ? {} : { disabled }),
      })),
    },
    onEmit: { Selected: ({ value }) => options.onSelect(value) },
    view: (parts) =>
      parts.root(h.div.class('flex flex-col gap-4')).children(
        parts.list(h.div.class(webClasses.tabList)).children(
          ...options.tabs.map((tab) =>
            parts
              .tab({
                element: h.button
                  .key(tab.value)
                  .class(
                    webClasses.tabButton,
                    parts.value === tab.value
                      ? 'bg-accent text-on-accent'
                      : 'text-fg hover:bg-hover',
                    tab.disabled ? 'opacity-50' : '',
                  ),
                value: tab.value,
              })
              .children(tab.label),
          ),
        ),
        ...options.tabs.map((tab) =>
          parts
            .panel({
              element: h.div.key(`panel-${tab.value}`).class('outline-none'),
              value: tab.value,
            })
            ?.children(tab.content),
        ),
      ),
  });
}

export function Badge<M>(h: Html.H<M>, options: BadgeOptions) {
  return h.span
    .class(
      'inline-flex items-center rounded-pill px-2.5 py-0.5 font-sans text-caption font-medium',
      badgeToneClass(options.tone),
    )
    .children(options.label);
}

export function Card<M>(h: Html.H<M>, options?: CardOptions) {
  return h.section.class(
    'flex flex-col gap-3 rounded-surface border border-line p-4',
    options?.raised ? 'bg-surface-raised shadow-raised' : 'bg-surface',
  );
}

export function Alert<M>(h: Html.H<M>, options: AlertOptions) {
  return h.div
    .attr('role', options.tone === 'danger' ? 'alert' : 'status')
    .class(
      'flex flex-col gap-1 rounded-surface border px-4 py-3 font-sans',
      alertToneClass(options.tone),
    )
    .children(
      h.p.class('text-label font-semibold').children(options.title),
      options.description === undefined
        ? false
        : h.p.class('text-body text-fg-muted').children(options.description),
    );
}

export function Menu<M>(h: Html.H<M>, options: MenuOptions<M>) {
  return UiMenu(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      open: options.open,
      items: options.items.map(({ value, label, disabled }) => ({
        value,
        label,
        ...(disabled === undefined ? {} : { disabled }),
      })),
      disabled: options.disabled,
    },
    onEmit: {
      Picked: ({ value }) => options.onSelect(value),
      RequestedOpen: () => options.onOpenChange(true),
      RequestedClose: () => options.onOpenChange(false),
      Highlighted: ignoreEvent,
      RequestedQuery: ignoreEvent,
      Settled: ignoreEvent,
    },
    view: (parts) =>
      h.div.class('relative inline-flex').children(
        parts.trigger({ element: h.button.class(webClasses.menuTrigger) }).children(options.label),
        parts.mounted
          ? parts.positioner(h.div.class('z-50')).children(
              parts.popup(h.div.class('min-w-44', webClasses.popupSurface)).children(
                parts.list(h.div.class('flex flex-col gap-0.5')).children(
                  ...options.items.map((item) =>
                    parts
                      .item({
                        element: h.div
                          .key(item.value)
                          .class(
                            webClasses.menuItem,
                            item.destructive ? 'text-danger' : 'text-fg',
                            item.disabled ? 'opacity-50' : '',
                          ),
                        value: item.value,
                      })
                      .children(item.label),
                  ),
                ),
              ),
            )
          : false,
      ),
  });
}

export function Spinner<M>(h: Html.H<M>, options?: SpinnerOptions) {
  return h.span
    .attr('role', 'status')
    .attr('aria-label', options?.label ?? 'Loading')
    .class(webClasses.spinnerBase, options?.size === 'large' ? 'h-8 w-8' : 'h-5 w-5');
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
export const Heading = <M>(h: Html.H<M>, level: 1 | 2 = 1) =>
  level === 1
    ? h.h1.class('font-sans text-heading font-semibold tracking-tight text-fg')
    : h.h2.class('font-sans text-title font-semibold tracking-tight text-fg');
