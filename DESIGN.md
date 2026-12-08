# Design System

Clutch ships a dark, near-black product aesthetic built for dense, technical software craft.
Surfaces step quietly from canvas to charcoal panel with hairline borders, crisp foreground text, and Inter plus Geist Mono typography.
The lavender-blue accent appears only on the brand mark, focus rings, active navigation indicators, and at most one primary CTA per screen.

## Load-bearing rules

Each rule names the failure it prevents. Apply the reason to a case the rule does not name.

1. **Use semantic tokens only.** Read colors, radii, shadows, spacing, typography, and motion from `packages/design-system/ui/theme.css`. Never hardcode hex, rgb, arbitrary pixel values, or `dark:` classes. Because: a hardcoded value misses the next restyle and skips the contrast ratio its token was measured for.
2. **Compose from `packages/design-system`.** Import shared controls from `@repo/design-system/ui/web/<name>` and `@repo/design-system/ui/native/<name>`. Never render raw `h.button`, `h.input`, `h.textarea`, or `h.select` in product screens. Because: a raw control drops the focus ring, the states and the native adapter that the shared one already has.
3. **One primary action per screen.** Pass an explicit `variant` on every `Button` in product code. Never place two `variant: 'primary'` buttons in the same view. Because: two primaries make the user choose which one the screen is for.
4. **Visible labels on every form field.** Compose inputs inside `Field` with a persistent `<label>`. Never use `placeholder` as the only label. Because: a placeholder disappears on the first keystroke, so the user forgets what the field asks, and a screen reader may not announce it.
5. **Start inside the workspace shell.** Workspace screens live inside the persistent `Sidebar` shell with crisp `SectionHeader`, `Card`, `DataTable`, and `Empty` surfaces. Never wrap forms or navigation in bare `List` cards with per-row `"Open"` buttons. Because: a screen outside the shell loses the navigation, and a row of "Open" buttons reads as a demo, not a product.
6. **Space with system.** Use parent `gap` instead of per-child margins, cap reading copy at `65ch`, set `tabular-nums` on numeric columns and counts, and keep touch targets at least `44x44px` on touch screens. Because: margins drift apart between screens, long lines tire the eye, proportional digits make counts jitter, and a small target makes a thumb miss.
7. **Every state is designed.** Handle default, hover, focus, pressed, disabled, loading, empty, and error states. Errors always carry three signals: border color, icon, and text. Because: an undesigned state is the one a user meets first when something goes wrong, and color alone fails a color-blind user.

The experience, the honest states and the copy rules live in the [UX thesis](./docs/design/ux.md).

## Common UI mistakes

Agents make these mistakes most. Check each one before handoff.

- **A placeholder as the only label.** Use `Field` with a visible label.
- **Two primaries.** Keep one `variant: 'primary'` `Button` in view. Make the others `secondary` or `ghost`.
- **A description that restates the title, the label or the action.** Delete it. Add a description only when a user would misunderstand the screen without it.
- **An empty state shown when the query failed.** An error is distinct from empty: it says what failed and offers a retry.
- **Loading as plain text where the layout will shift.** Use `Skeleton` in the shape of the content, and only for data the device does not have.
- **A dialog that closes, or a screen that navigates, before the server confirms.** For a write that waits for the server, keep the dialog open with its action pending until the answer arrives.
- **A destructive or submit action left enabled while pending.** Disable it and show its pending state, so a second press sends nothing.
- **Internal vocabulary or a raw error string in UI copy.** Say what happened and the next action in the user's words.
- **Information only on hover.** A touch screen has no hover. Keep each consequence, permission and cost visible.
- **A tooltip as an icon button's accessible name.** Give the `IconButton` its own `ariaLabel`. The tooltip only repeats it.
- **Animated keyboard navigation or pointer-following.** A list moved by arrow keys and a highlight that tracks the pointer change instantly. Motion there makes the interface feel slow.
- **`transition-all`.** It animates layout properties by accident. Name each property, or use `transition-control` or `transition-field`.

## Reference guides

Load only the file your current task needs:

| Topic                                 | File                                                                                     | Read when                                                              |
| ------------------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| UX thesis: screens, states, copy      | [docs/design/ux.md](./docs/design/ux.md)                                                 | Adding or changing anything a user sees or reads                       |
| Tokens, surfaces, typography, motion  | [docs/design/tokens.md](./docs/design/tokens.md)                                         | Choosing backgrounds, text, borders, shadows, type sizes, or durations |
| Buttons, icon buttons, and links      | [docs/design/buttons.md](./docs/design/buttons.md)                                       | Adding any action, toolbar control, or navigation link                 |
| Forms, fields, and validation         | [docs/design/forms.md](./docs/design/forms.md)                                           | Building inputs, auth screens, settings, or inline validation          |
| Layout, workspace shell, and surfaces | [docs/design/layout-and-shell.md](./docs/design/layout-and-shell.md)                     | Designing a new screen, sidebar, card grid, or empty state             |
| Native & mobile floating tab bar      | [docs/design/mobile-navigation.md](./docs/design/mobile-navigation.md)                   | Designing or implementing mobile web (`< 64rem`) or native bottom tabs |
| Component inventory and vocabulary    | [docs/design/components.md](./docs/design/components.md)                                 | Choosing between components or checking exact UI terms                 |
| Cross-platform styling architecture   | [docs/contributing/architecture/styling.md](./docs/contributing/architecture/styling.md) | Editing StyleX modules, native token compilation, or porting controls  |
| Design token principles               | [docs/principles/design-tokens.md](./docs/principles/design-tokens.md)                   | Adding a new semantic role to `theme.css`                              |

## Pre-handoff UI checklist

Before finishing any UI change, verify each item on the rendered screen:

- At most one `variant: 'primary'` `Button` is visible.
- Every `Button` in `apps/` and `features/` declares an explicit `variant`.
- Every form control has a visible label wired through `Field` or an explicit `<label for>`.
- Empty states use `Empty` or `EmptyState` with a clear reason and next action.
- Headings use tight negative tracking (`Typography` or `SectionHeader`), and body prose stays within `65ch`.
- Every numeric count or table column uses `tabular-nums`.
- Interactive elements preserve a visible `2px` focus ring with `2px` offset.
- No `transition-all`, no arbitrary bracket values, and no raw color values appear in product code.
