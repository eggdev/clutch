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

## Typography

Geist Sans is the default on web and native. The shared `--font-sans` token
is the source of the family; the token generator writes the native family.
Use the design system Text, Button and TextField builders so native text and
inputs receive it, with normal (400), medium (500) and semibold (600) weights.
On native, use `Heading` for a page heading (level 1) or a section heading
(level 2). It takes the line height of `--text-heading` or `--text-title`.
A larger font size over the body line height clips the tops of glyphs on iOS.

Web preloads a bundled variable WOFF2 and disables synthetic weights. Native
embeds the three static TTF weights with the upstream `expo-font` config
plugin, so it needs a new native build after font changes. Neither platform
fetches fonts from a third-party service. Font source, version and license
are recorded in `packages/design-system/ui/fonts/README.md`.

## Views

`ui/web/` and `ui/native/` expose per-component modules backed by one shared
options contract in `packages/design-system/ui/options.ts`. Shared controls
include `Button`, `TextField`, `TextArea`, `Checkbox`, `Switch`, `Select`,
`Dialog`, `Tabs`, `Badge`, `Card`, `Alert`, `Menu`, `Spinner`, `Screen`,
`List`, `ListItem`, `ListHeader`, `ListNote`, `Text` and `Heading`.

`ui/web/` wraps `effect/ui/kit` primitives with semantic `theme.css` tokens.
Fields have accessible names and 16px text. Buttons preserve keyboard focus
while pending. Semantic HTML supplies lists, headings and landmarks.

`ui/native/` wraps `@effect/ui-native/kit` controls (`Pressable`, `SafeArea`,
`Switch`, `Modal`, `ActivityIndicator`) and native builders. Controls keep
44-point touch targets and use generated style tokens. `NativeThemeProvider`
in `ui/native/theme.ts` follows `Appearance` changes and shares the active
palette. Feature Models and commands are shared while platform views remain
separate. NativeWind and CSS-to-native compilers are not used.

Only `packages/design-system` imports `effect/ui/kit` or `@effect/ui-native/kit`
primitives, enforced by `repo-imports/languages` in
`docs/contributing/architecture/primitives.yaml`. Documented exceptions cover
screen virtualization (`VirtualList`) and the native navigation stack.
`check-design-system` verifies file, export and option-type parity across
`ui/web/` and `ui/native/`.

Native owns the safe areas in two places. The app root draws the themed
`Header`, which takes the top inset. Each page renders inside `Screen`,
which takes the bottom inset. Both fill their insets with the page
background, so no inset shows the window in either scheme. Do not wrap the
app root in a `SafeArea`.

Native lists follow the web layout. A `List` sits at the 16-point page
gutter. Headings, notes and row text sit 16 points inside it, at 32 points.
`ListHeader` and `ListNote` line a heading row or a note up with the
rows. `ListRow` draws a virtual list's rows as one `List`, since those rows
cannot sit inside one.

## Verification

Run the notes web and native flows after changing controls. The web flow
checks accessibility at each visible step. Test-host tests cover both
vocabularies and the shared pool. Real device proof is still required for
native keyboard, safe area, touch and navigation behavior.
