import { Appearance, Pressable, SafeArea } from '@effect/ui-native/kit';
import type * as Native from '@effect/ui-native/Native';
import { nativeMetrics, nativeTokens } from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import type { ButtonOptions, TextFieldOptions } from '@repo/design-system/ui/options';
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

/** `small` has no effect on native: a touch screen keeps the full control height. */
export function Button<M>(h: ThemedH<M>, options: ButtonOptions<M>) {
  const colors = h.reads.theme;
  return Pressable(h, {
    onPress: options.onPress,
    props: {
      disabled: options.disabled,
      pressedStyle: { backgroundColor: options.primary ? colors.accentHover : colors.press },
    },
  })
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', options.label)
    .style({
      minHeight: nativeMetrics.controlHeight,
      paddingHorizontal: nativeMetrics.spacing * 4,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: nativeMetrics.radiusControl,
      backgroundColor: options.primary ? colors.accent : colors.surface,
      borderWidth: options.primary ? 0 : 1,
      borderColor: colors.line,
      opacity: options.disabled ? 0.5 : 1,
    })
    .children(
      h.text
        .style({
          color: options.primary ? colors.onAccent : colors.fg,
          fontFamily: nativeMetrics.fontFamily,
          fontSize: nativeMetrics.textLabel,
          fontWeight: '600',
        })
        .children(options.label),
    );
}

export function TextField<M>(h: ThemedH<M>, options: TextFieldOptions<M>) {
  const colors = h.reads.theme;
  return h.input
    .value(options.value)
    .placeholder(options.label)
    .prop('accessibilityLabel', options.label)
    .prop('secureTextEntry', options.kind === 'password')
    .prop('maxLength', options.maxLength ?? 200)
    .prop('placeholderTextColor', colors.fgMuted)
    .style({
      minHeight: nativeMetrics.controlHeight,
      minWidth: 0,
      flex: 1,
      fontFamily: nativeMetrics.fontFamily,
      fontSize: nativeMetrics.textBody,
      color: colors.fg,
      borderRadius: nativeMetrics.radiusControl,
    })
    .on('input', ({ value }) => options.onUpdate(value));
}

/**
 * A page of the stack. It insets past the home indicator, and its background fills that inset in the theme.
 * The app header takes the top inset, so a page under it gets none.
 */
export const Screen = <M>(h: ThemedH<M>) =>
  SafeArea(h).style({ flex: 1, backgroundColor: h.reads.theme.bg });
/** The app header: it insets past the status bar, and fills that inset with the page background. */
export const Header = <M>(h: ThemedH<M>) =>
  SafeArea(h).style({ backgroundColor: h.reads.theme.bg });
export const List = <M>(h: ThemedH<M>) =>
  h.view.style({
    borderWidth: 1,
    borderColor: h.reads.theme.line,
    borderRadius: nativeMetrics.radiusSurface,
    backgroundColor: h.reads.theme.surface,
    overflow: 'hidden',
  });
export const ListItem = <M>(h: ThemedH<M>) =>
  h.view.style({
    minHeight: nativeMetrics.rowHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: nativeMetrics.spacing * 3,
    paddingHorizontal: nativeMetrics.spacing * 4,
    borderBottomWidth: 1,
    borderBottomColor: h.reads.theme.line,
  });
export const Text = <M>(h: ThemedH<M>) =>
  h.text.style({
    color: h.reads.theme.fg,
    fontFamily: nativeMetrics.fontFamily,
    fontSize: nativeMetrics.textBody,
    lineHeight: nativeMetrics.bodyLineHeight,
  });
/**
 * A row of a list whose rows can't sit in one `List`, such as the rows of a virtual list.
 * It draws its share of the list's border, so the rows read as one `List` at the page gutter.
 */
export const ListRow = <M>(h: ThemedH<M>, position: { first: boolean; last: boolean }) =>
  ListItem(h).style({
    marginHorizontal: nativeMetrics.spacing * 4,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderTopWidth: position.first ? 1 : 0,
    borderColor: h.reads.theme.line,
    borderTopLeftRadius: position.first ? nativeMetrics.radiusSurface : 0,
    borderTopRightRadius: position.first ? nativeMetrics.radiusSurface : 0,
    borderBottomLeftRadius: position.last ? nativeMetrics.radiusSurface : 0,
    borderBottomRightRadius: position.last ? nativeMetrics.radiusSurface : 0,
    backgroundColor: h.reads.theme.surface,
  });
/** The heading row of a list: its text lines up with the text of the list's rows. */
export const ListHeader = <M>(h: ThemedH<M>) =>
  h.view.style({
    minHeight: nativeMetrics.controlHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: nativeMetrics.spacing * 2,
    paddingHorizontal: nativeMetrics.spacing * 4,
  });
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
