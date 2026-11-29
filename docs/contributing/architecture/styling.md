# Styling

| Surface | Vocabulary                                 | Tokens                                                 |
| ------- | ------------------------------------------ | ------------------------------------------------------ |
| Web     | Effect UI HTML builders and Tailwind       | `packages/design-system/ui/theme.css`                  |
| Native  | Effect UI native builders and kit controls | Generated `packages/design-system/ui/native-tokens.ts` |

## Tokens

The CSS theme is the source of semantic colors, spacing, typography and
control shapes. Keep text, surface, border, focus, accent and danger roles
consistent between light and dark schemes. Views use the design system's
controls and token names rather than inventing new colors.

Run `mise exec -- bun tools/design-tokens.ts` after changing a palette.
The generator reads the light and dark blocks and fails if a required role
is absent. It writes the native palette. Do not edit generated values.

## Views

`web.ts` wraps Effect UI Kit Button and Input and returns builders, so
callers can add children, layout classes and event handlers. Fields have
accessible names and 16px text. Buttons preserve keyboard focus while
pending. Semantic HTML supplies lists, headings and landmarks.

`native.ts` wraps Pressable, SafeArea and native inputs. Controls have
44-point touch targets and use native props and style objects.
`NativeThemeProvider` follows Appearance changes and shares the active
palette. Feature Models and commands are shared; platform views remain
separate. NativeWind and a CSS-to-native compiler are not used.

## Verification

Run the notes web and native flows after changing controls. The web flow
checks accessibility at each visible step. Test-host tests cover both
vocabularies and the shared pool. Real device proof is still required for
native keyboard, safe area, touch and navigation behavior.
