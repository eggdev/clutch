import {
  ActivityIndicator,
  Appearance,
  Modal,
  Pressable,
  SafeArea,
  Switch as UiSwitch,
} from '@effect/ui-native/kit';
import type * as Native from '@effect/ui-native/Native';
import {
  alertColors,
  badgeColors,
  buttonColors,
  checkboxGlyph,
  nativeStyles,
} from '@repo/design-system/ui/native-styles';
import { nativeMetrics, nativeTokens } from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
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
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const ThemeMessage = UiSchema.TaggedEnum({
  ChangedScheme: { scheme: Schema.Literals(['light', 'dark']) },
});
/** Shares the palette of the device's appearance with each component below it that reads `theme`. */
export const NativeThemeProvider = Component.define({
  name: 'NativeThemeProvider',
  model: Schema.Struct({ scheme: Schema.Literals(['light', 'dark']) }),
  message: ThemeMessage,
  shares: ({ model }) => nativeTokens[model.scheme],
}).make({
  init: () => ({ scheme: 'light' }),
  update: { ChangedScheme: ($, { scheme }) => $.evolve({ scheme }) },
  subscriptions: () => [Appearance.onChange((scheme) => ThemeMessage.ChangedScheme({ scheme }))],
});
/** The `reads` of a component that renders the native design system. */
export const nativeThemeReads = { theme: NativeThemeProvider };

/** The view helper of a component that lists `nativeThemeReads`. The components take their palette from it. */
export type ThemedH<M> = Native.H<M> & { readonly reads: { readonly theme: NativePalette } };

/** A page of the stack. It insets past the home indicator and fills that inset in the theme. */
export const Screen = <M>(h: ThemedH<M>) =>
  SafeArea(h).style({ flex: 1, backgroundColor: h.reads.theme.bg });
/** The app header: it insets past the status bar and fills that inset with the page background. */
export const Header = <M>(h: ThemedH<M>) =>
  SafeArea(h).style({ backgroundColor: h.reads.theme.bg });
export const List = <M>(h: ThemedH<M>) => h.view.style(nativeStyles.list(h.reads.theme));
export const ListItem = <M>(h: ThemedH<M>) => h.view.style(nativeStyles.listItem(h.reads.theme));
export const Text = <M>(h: ThemedH<M>) => h.text.style(nativeStyles.bodyText(h.reads.theme));
/** A row of a virtual list, drawing its share of the surrounding List border at the page gutter. */
export const ListRow = <M>(h: ThemedH<M>, position: { first: boolean; last: boolean }) =>
  ListItem(h).style(nativeStyles.listRow(h.reads.theme, position));
/** The heading row of a list: its text lines up with the text of the list's rows. */
export const ListHeader = <M>(h: ThemedH<M>) => h.view.style(nativeStyles.listHeader());
/** A note under a list's heading, lined up with the text of the list's rows. */
export const ListNote = <M>(h: ThemedH<M>) =>
  Text(h).style({ paddingHorizontal: nativeMetrics.spacing * 4 });
/** A heading: level 1 for the page, level 2 for a section. Its line fits the font, so no glyph is clipped. */
export const Heading = <M>(h: ThemedH<M>, level: 1 | 2 = 1) =>
  Text(h)
    .prop('role', 'heading')
    .prop('accessibilityLevel', level)
    .style({
      fontSize: level === 1 ? nativeMetrics.textHeading : nativeMetrics.textTitle,
      lineHeight: level === 1 ? nativeMetrics.headingLineHeight : nativeMetrics.titleLineHeight,
      fontWeight: '600',
    });

/** `small` has no effect on native: a touch screen keeps the full control height. */
export function Button<M>(h: ThemedH<M>, options: ButtonOptions<M>) {
  const colors = h.reads.theme;
  const style = buttonColors(colors, options);
  return Pressable(h, {
    onPress: options.onPress,
    props: { disabled: options.disabled, pressedStyle: { backgroundColor: style.pressed } },
  })
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', options.label)
    .style(nativeStyles.button(colors, style, options.disabled))
    .children(h.text.style(nativeStyles.labelText(style.text)).children(options.label));
}

export function TextField<M>(h: ThemedH<M>, options: TextFieldOptions<M>) {
  const colors = h.reads.theme;
  return h.input
    .value(options.value)
    .placeholder(options.label)
    .prop('accessibilityLabel', options.label)
    .prop('secureTextEntry', options.kind === 'password')
    .prop('editable', !options.disabled)
    .prop('maxLength', options.maxLength ?? 200)
    .prop('placeholderTextColor', colors.fgMuted)
    .style(nativeStyles.textField(colors, options.disabled))
    .on('input', ({ value }) => options.onUpdate(value));
}

export function TextArea<M>(h: ThemedH<M>, options: TextAreaOptions<M>) {
  const colors = h.reads.theme;
  const rows = options.rows ?? 4;
  return h.input
    .value(options.value)
    .placeholder(options.placeholder ?? options.label)
    .prop('accessibilityLabel', options.label)
    .prop('multiline', true)
    .prop('numberOfLines', rows)
    .prop('editable', !options.disabled)
    .prop('maxLength', options.maxLength ?? 2000)
    .prop('placeholderTextColor', colors.fgMuted)
    .style(nativeStyles.textArea(colors, rows, options.disabled))
    .on('input', ({ value }) => options.onUpdate(value));
}

export function Checkbox<M>(h: ThemedH<M>, options: CheckboxOptions<M>) {
  const colors = h.reads.theme;
  const active = options.checked || Boolean(options.indeterminate);
  return Pressable(h, {
    onPress: options.onToggle(!options.checked),
    props: { disabled: options.disabled, pressedStyle: { opacity: 0.8 } },
  })
    .prop('accessible', true)
    .prop('accessibilityRole', 'checkbox')
    .prop('accessibilityLabel', options.label)
    .prop('accessibilityState', {
      checked: options.indeterminate ? 'mixed' : options.checked,
      disabled: Boolean(options.disabled),
    })
    .style(nativeStyles.controlRow(options.disabled))
    .children(
      h.view
        .style(nativeStyles.checkboxBox(colors, active))
        .children(
          h.text
            .style(nativeStyles.captionText(colors.onAccent, '600'))
            .children(checkboxGlyph(options.checked, options.indeterminate)),
        ),
      Text(h).children(options.label),
    );
}

export function Switch<M>(h: ThemedH<M>, options: SwitchOptions<M>) {
  const colors = h.reads.theme;
  return h.view
    .style({ ...nativeStyles.controlRow(options.disabled), justifyContent: 'space-between' })
    .children(
      Text(h).children(options.label),
      UiSwitch(h, {
        props: {
          checked: options.checked,
          disabled: options.disabled,
          thumbColor: colors.surface,
          trackColor: { false: colors.lineStrong, true: colors.accent },
          iosBackgroundColor: colors.lineStrong,
        },
        onToggle: ({ checked }) => options.onToggle(checked),
      }).prop('accessibilityLabel', options.label),
    );
}

export function Select<M>(h: ThemedH<M>, options: SelectOptions<M>) {
  const colors = h.reads.theme;
  const selected = options.options.find((item) => item.value === options.value);
  return h.view.style({ gap: nativeMetrics.spacing }).children(
    h.text.style(nativeStyles.labelText(colors.fg, '500')).children(options.label),
    Pressable(h, {
      onPress: options.onOpenChange(!options.open),
      props: { disabled: options.disabled, pressedStyle: { backgroundColor: colors.press } },
    })
      .prop('accessible', true)
      .prop('accessibilityRole', 'combobox')
      .prop('accessibilityLabel', options.label)
      .style(nativeStyles.selectTrigger(colors, options.disabled))
      .children(
        Text(h)
          .style({ color: selected ? colors.fg : colors.fgMuted })
          .children(selected?.label ?? options.placeholder ?? options.label),
        h.text.style(nativeStyles.captionText(colors.fgMuted)).children('▾'),
      ),
    options.open
      ? Modal(h, {
          onRequestClose: options.onOpenChange(false),
          animationType: 'fade',
          transparent: true,
        }).children(
          h.view.style(nativeStyles.modalBackdrop(colors)).children(
            List(h)
              .style({ backgroundColor: colors.surfaceRaised })
              .children(
                ...options.options.map((item) =>
                  Pressable(h, {
                    onPress: options.onSelect(item.value),
                    props: {
                      disabled: item.disabled,
                      pressedStyle: { backgroundColor: colors.press },
                    },
                  })
                    .key(item.value)
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', item.label)
                    .style(nativeStyles.sheetRow(colors, item.disabled))
                    .children(
                      Text(h).children(item.label),
                      item.value === options.value
                        ? h.text.style({ color: colors.accent, fontWeight: '600' }).children('✓')
                        : false,
                    ),
                ),
              ),
          ),
        )
      : false,
  );
}

export function Dialog<M, R = never>(
  h: ThemedH<M>,
  options: DialogOptions<M, Native.NoTextInput<M, R>>,
) {
  if (!options.open) {
    return false;
  }
  const colors = h.reads.theme;
  return Modal(h, {
    onRequestClose: options.onClose,
    animationType: 'fade',
    transparent: true,
  }).children(
    h.view.style(nativeStyles.modalBackdrop(colors)).children(
      h.view.style(nativeStyles.dialogCard(colors)).children(
        Heading(h, 2).children(options.title),
        options.description === undefined
          ? false
          : Text(h).style({ color: colors.fgMuted }).children(options.description),
        options.content,
        h.view
          .style({
            flexDirection: 'row',
            justifyContent: 'flex-end',
            gap: nativeMetrics.spacing * 2,
          })
          .children(
            Button(h, { label: options.closeLabel ?? 'Close', onPress: options.onClose }),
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
  );
}

export function Tabs<M, R = never>(
  h: ThemedH<M>,
  options: TabsOptions<M, Native.NoTextInput<M, R>>,
) {
  const colors = h.reads.theme;
  const active = options.tabs.find((tab) => tab.value === options.value);
  return h.view.style({ gap: nativeMetrics.spacing * 4 }).children(
    h.view
      .prop('accessibilityRole', 'tablist')
      .style(nativeStyles.tabList(colors))
      .children(
        ...options.tabs.map((tab) => {
          const selected = tab.value === options.value;
          return Pressable(h, {
            onPress: options.onSelect(tab.value),
            props: { disabled: tab.disabled, pressedStyle: { opacity: 0.85 } },
          })
            .key(tab.value)
            .prop('accessible', true)
            .prop('accessibilityRole', 'tab')
            .prop('accessibilityLabel', tab.label)
            .prop('accessibilityState', { selected, disabled: Boolean(tab.disabled) })
            .style(nativeStyles.tabButton(colors, selected, tab.disabled))
            .children(
              h.text
                .style(nativeStyles.labelText(selected ? colors.onAccent : colors.fg))
                .children(tab.label),
            );
        }),
      ),
    active?.content,
  );
}

export function Badge<M>(h: ThemedH<M>, options: BadgeOptions) {
  const style = badgeColors(h.reads.theme, options.tone);
  return h.view
    .style(nativeStyles.badge(style.border, style.background))
    .children(h.text.style(nativeStyles.captionText(style.text)).children(options.label));
}

export function Card<M>(h: ThemedH<M>, options?: CardOptions) {
  return h.view.style(nativeStyles.card(h.reads.theme, options?.raised));
}

export function Alert<M>(h: ThemedH<M>, options: AlertOptions) {
  const colors = h.reads.theme;
  const style = alertColors(colors, options.tone);
  return h.view
    .prop('accessibilityRole', 'alert')
    .style(nativeStyles.alert(colors, style.border))
    .children(
      h.text.style(nativeStyles.labelText(style.title)).children(options.title),
      options.description === undefined
        ? false
        : Text(h).style({ color: colors.fgMuted }).children(options.description),
    );
}

export function Menu<M>(h: ThemedH<M>, options: MenuOptions<M>) {
  const colors = h.reads.theme;
  return h.view.children(
    Button(h, {
      label: options.label,
      onPress: options.onOpenChange(!options.open),
      ...(options.disabled === undefined ? {} : { disabled: options.disabled }),
    }),
    options.open
      ? Modal(h, {
          onRequestClose: options.onOpenChange(false),
          animationType: 'fade',
          transparent: true,
        }).children(
          h.view.style(nativeStyles.modalBackdrop(colors)).children(
            List(h)
              .style({ backgroundColor: colors.surfaceRaised })
              .children(
                ...options.items.map((item) =>
                  Pressable(h, {
                    onPress: options.onSelect(item.value),
                    props: {
                      disabled: item.disabled,
                      pressedStyle: { backgroundColor: colors.press },
                    },
                  })
                    .key(item.value)
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'menuitem')
                    .prop('accessibilityLabel', item.label)
                    .style(nativeStyles.sheetRow(colors, item.disabled))
                    .children(
                      h.text
                        .style(
                          nativeStyles.labelText(
                            item.destructive ? colors.danger : colors.fg,
                            '500',
                          ),
                        )
                        .children(item.label),
                    ),
                ),
              ),
          ),
        )
      : false,
  );
}

export function Spinner<M>(h: ThemedH<M>, options?: SpinnerOptions) {
  return ActivityIndicator(h, {
    props: { size: options?.size ?? 'small', color: h.reads.theme.accent, animating: true },
  }).prop('accessibilityLabel', options?.label ?? 'Loading');
}
