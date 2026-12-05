import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { nativeTokens } from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { List, ListHeader, ListItem, ListNote, ListRow } from '@repo/design-system/ui/native/list';
import { Screen } from '@repo/design-system/ui/native/screen';
import { TextField } from '@repo/design-system/ui/native/text-field';
import { NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ButtonVariant } from '@repo/design-system/ui/options';
import { Effect, Layer, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

/*
 * The style objects that the native Button, List and TextField draw, in both
 * palettes. Their styles are generated from the shared StyleX files, so this
 * pins each value that the generation must keep.
 */
const byProp = (name: string, value: string): Locator.Locator =>
  Locator.make(`${name} ${value}`, (root) =>
    Locator.elements(root).filter((node) => node.props?.[name] === value),
  );
const byLabel = (label: string) => byProp('accessibilityLabel', label);

const variants: ReadonlyArray<ButtonVariant> = ['default', 'primary', 'danger', 'ghost'];
const buttonSamples = variants.flatMap((variant) =>
  [false, true].flatMap((small) =>
    [false, true].map((disabled) => ({
      variant,
      small,
      disabled,
      label: `${variant}${small ? ' small' : ''}${disabled ? ' disabled' : ''}`,
    })),
  ),
);
const rowSamples = [false, true].flatMap((first) =>
  [false, true].map((last) => ({ first, last, id: `row ${first} ${last}` })),
);

const SampleMessage = UiSchema.TaggedEnum({ Pressed: {}, Typed: { value: Schema.String } });

const StyleSamples = Native.component({
  name: 'NativeDesignSystemStyleSamples',
  model: Schema.Struct({}),
  message: SampleMessage,
  reads: nativeThemeReads,
}).make({
  init: () => ({}),
  update: { Pressed: ($) => $, Typed: ($) => $ },
  view: (h) =>
    Screen(h).children(
      ...buttonSamples.map(({ variant, small, disabled, label }) =>
        Button(h, { label, variant, small, disabled, onPress: SampleMessage.Pressed() }),
      ),
      List(h).prop('testID', 'list'),
      ListItem(h).prop('testID', 'item'),
      ...rowSamples.map(({ first, last, id }) => ListRow(h, { first, last }).prop('testID', id)),
      ListHeader(h).prop('testID', 'header'),
      ListNote(h).prop('testID', 'note'),
      TextField(h, {
        label: 'enabled',
        value: '',
        onUpdate: (value) => SampleMessage.Typed({ value }),
      }),
      TextField(h, {
        label: 'disabled',
        value: '',
        disabled: true,
        onUpdate: (value) => SampleMessage.Typed({ value }),
      }),
    ),
});

const StyleRoot = Native.component({
  name: 'NativeDesignSystemStyleRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => StyleSamples(h, {}) }),
});

/** The style each control drew before StyleX generated it, for each palette. */
const expected = (t: NativePalette) => {
  const background: Record<ButtonVariant, string> = {
    default: t.surface,
    primary: t.accent,
    danger: t.danger,
    ghost: 'transparent',
  };
  const pressed: Record<ButtonVariant, Record<string, unknown>> = {
    default: { backgroundColor: t.press },
    primary: { backgroundColor: t.accentHover },
    danger: { backgroundColor: t.danger, opacity: 0.85 },
    ghost: { backgroundColor: t.press },
  };
  const item = {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: t.line,
  };
  const field = (label: string, disabled: boolean) => ({
    value: '',
    placeholder: label,
    accessibilityLabel: label,
    secureTextEntry: false,
    editable: !disabled,
    maxLength: 200,
    placeholderTextColor: t.fgMuted,
    minHeight: 44,
    minWidth: 0,
    flex: 1,
    fontFamily: 'Geist',
    fontSize: 16,
    color: t.fg,
    borderRadius: 8,
    opacity: disabled ? 0.5 : 1,
  });
  return {
    buttons: buttonSamples.map(({ variant, disabled, label }) => ({
      view: {
        accessible: true,
        accessibilityRole: 'button',
        accessibilityLabel: label,
        minHeight: 44,
        paddingHorizontal: 16,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 8,
        backgroundColor: background[variant],
        borderWidth: variant === 'default' ? 1 : 0,
        borderColor: t.line,
        opacity: disabled ? 0.5 : 1,
        ...(disabled
          ? { accessibilityState: { disabled: true } }
          : { collapsable: false, focusable: true }),
      },
      pressed: disabled ? undefined : pressed[variant],
      text: {
        color: variant === 'primary' || variant === 'danger' ? t.onAccent : t.fg,
        fontFamily: 'Geist',
        fontSize: 15,
        fontWeight: '600',
      },
    })),
    list: {
      borderWidth: 1,
      borderColor: t.line,
      borderRadius: 12,
      backgroundColor: t.surface,
      overflow: 'hidden',
      testID: 'list',
    },
    item: { ...item, testID: 'item' },
    rows: rowSamples.map(({ first, last, id }) => ({
      ...item,
      marginHorizontal: 16,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderTopWidth: first ? 1 : 0,
      borderColor: t.line,
      borderTopLeftRadius: first ? 12 : 0,
      borderTopRightRadius: first ? 12 : 0,
      borderBottomLeftRadius: last ? 12 : 0,
      borderBottomRightRadius: last ? 12 : 0,
      backgroundColor: t.surface,
      testID: id,
    })),
    header: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      paddingHorizontal: 16,
      testID: 'header',
    },
    note: {
      color: t.fg,
      fontFamily: 'Geist',
      fontSize: 16,
      lineHeight: 24,
      paddingHorizontal: 16,
      testID: 'note',
    },
    fields: [field('enabled', false), field('disabled', true)],
  };
};

/** A copy of what a node holds now: the host changes its props in place. */
const plain = (value: unknown) => structuredClone(value);

test('native controls keep their style in each palette', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const device = yield* TestDevice.TestDevice;
        const play = yield* Play.make(StyleRoot, {});
        const props = (locator: Locator.Locator) => plain(play.root.get(locator).props);
        const drawn = () => ({
          buttons: buttonSamples.map(({ label }) => {
            const button = play.root.get(byLabel(label));
            if (button._tag !== 'Element') {
              throw new Error(`${label} is not an element.`);
            }
            const text = button.children.find((child) => child.tag === 'text');
            const press = button.eventOptions['pressIn'];
            return {
              view: plain(button.props),
              pressed: plain(press && 'pressedStyle' in press ? press.pressedStyle : undefined),
              text: plain(text?.props),
            };
          }),
          list: props(byProp('testID', 'list')),
          item: props(byProp('testID', 'item')),
          rows: rowSamples.map(({ id }) => props(byProp('testID', id))),
          header: props(byProp('testID', 'header')),
          note: props(byProp('testID', 'note')),
          fields: ['enabled', 'disabled'].map((label) => props(byLabel(label))),
        });
        yield* TestHost.settle;
        expect(drawn()).toStrictEqual(expected(nativeTokens.light));
        device.setColorScheme('dark');
        yield* TestHost.settle;
        expect(drawn()).toStrictEqual(expected(nativeTokens.dark));
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')))),
  );
});
