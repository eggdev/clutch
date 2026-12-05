# Styling

Web and native have separate host controls backed by the same design tokens.

## Tokens

[The CSS theme](../../../packages/design-system/ui/theme.css) owns shared tokens.
Clutch uses the incoming Linear palette in both appearance modes on web and native. Regenerate native tokens with
`mise exec -- bun run tokens`.

The Effect gallery at commit `9f28e312` is the migration baseline. Some foregrounds intentionally differ for contrast. The link Button uses `--accent-text` in place of the
primary fill color. The sidebar group label uses `--group-label` in place of muted
text at 60% opacity. Against the page background (`#08090a`), the contrast ratios
change from 4.24 to 5.63 and from 3.28 to 5.29 respectively. Onboarding uses the same accessible accent for active labels.
Locked tags use the information foreground, and downward stat-card changes use
the error foreground. Success and warning notifications retain their status hues
with darker tinted backgrounds so the receipt action remains readable. Keep the source primary fill (`#5e6ad2`) on filled buttons.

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

## StyleX components

`Button`, `List` and `TextField` take their style from StyleX, not from
Tailwind classes. Each has one style file in
[`ui/styles/`](../../../packages/design-system/ui/styles/), written with the
tokens of `tokens.stylex.ts`. That file is generated from the theme.
`bun run tokens --check` holds style files to the token rules that the class
lint holds Tailwind classes to. It fails on a raw color, size, radius or
duration, on a variable that theme.css lacks, and on a transition of every
property. Each
token reads its theme variable, so a value still lives only in theme.css and
a nested scheme still applies. The other components keep Tailwind.

On the web, StyleX compiles the style file into atomic classes. Its rules sit
in cascade layers after Tailwind's preflight. Tailwind's utilities have no
layer, so a class that a caller adds still wins over the component's style.
Tests compile StyleX through the `tools/testing/stylex.ts` preload.

On native, `mise exec -- bun run tokens` evaluates each style file and writes
its native style to `ui/native/styles/`. It drops what native does not draw:
hover, the focus ring, transitions, outlines, the cursor and shadows. It turns
`:active` into the pressed style, `:disabled` and `aria-disabled` into the
disabled style, and theme variables into the native palette and sizes. It
fails on a layout native cannot draw, such as a grid or a fixed position.
Where native draws a control differently on purpose, the style file exports a
`<name>Native` override that only native reads. Keep overrides few: each one is
a place where the two hosts differ.

## Verification

Run the notes web and native flows after changing controls. The web flow
checks accessibility at each visible step. Test-host tests cover both
vocabularies and the shared pool. Real device proof is still required for
native keyboard, safe area, touch and navigation behavior.

## Porting Effect controls

Run `mise exec -- bun run port:styles source.css component.ts output-directory` against the incoming app's installed theme. The command converts static builder class calls and conditional class arguments into a StyleX module and component. It preserves caller class names, resolves Tailwind variables in cascade order within each utility, and reports unsupported selectors and dynamic expressions. Port class factories, DOM mounts, gestures, and accessibility behavior explicitly on each host. Compare the rendered gallery, including interaction states, before registering a component.
