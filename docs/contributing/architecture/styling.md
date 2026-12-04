# Styling

Web and native have separate host controls backed by the same design tokens.

## Tokens

[The CSS theme](../../../packages/design-system/ui/theme.css) owns shared tokens.
Preserve the meaning of each role across themes. Regenerate native tokens with
`mise exec -- bun run tokens`.

## Typography

Font assets and build requirements live in the
[font record](../../../packages/design-system/ui/fonts/README.md). Native page
and section headings use their own line heights. Check larger type on a real
device because iOS may clip it even when web typography looks right.

## Views

The [shared options](../../../packages/design-system/ui/options.ts) and
[parity check](../../../tools/check-design-system.ts) define the platform
contract. Change the wrapper when a product needs a new control state.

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
