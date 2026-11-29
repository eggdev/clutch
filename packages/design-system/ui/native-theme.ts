import { Component, UiSchema } from '@effect/ui';
import { Appearance } from '@effect/ui-native/kit';
import { nativeTokens } from '@repo/design-system/ui/native-tokens';
import { Schema } from 'effect';

const ThemeMessage = UiSchema.TaggedEnum({
  ChangedScheme: { scheme: Schema.Literals(['light', 'dark']) },
});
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
export const nativeThemeReads = { theme: NativeThemeProvider };
