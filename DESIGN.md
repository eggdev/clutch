# Design System

Clutch ships a dark, near-black product aesthetic built for dense, technical software craft.
Surfaces step quietly from canvas to charcoal panel with hairline borders, crisp foreground text, and Inter plus Geist Mono typography.
The lavender-blue accent appears only on the brand mark, focus rings, active navigation indicators, and at most one primary CTA per screen.

## Load-bearing rules

1. **Use semantic tokens only.** Read colors, radii, shadows, spacing, typography, and motion from `packages/design-system/ui/theme.css`. Never hardcode hex, rgb, arbitrary pixel values, or `dark:` classes.
2. **Compose from `packages/design-system`.** Import shared controls from `@repo/design-system/ui/web/<name>` and `@repo/design-system/ui/native/<name>`. Never render raw `h.button`, `h.input`, `h.textarea`, or `h.select` in product screens.
3. **One primary action per screen.** Pass an explicit `variant` on every `Button` in product code. Never place two `variant: 'primary'` buttons in the same view.
4. **Visible labels on every form field.** Compose inputs inside `Field` with a persistent `<label>`. Never use `placeholder` as the only label.
5. **Start inside the workspace shell.** Workspace screens live inside the persistent `Sidebar` shell with crisp `SectionHeader`, `Card`, `DataTable`, and `Empty` surfaces. Never wrap forms or navigation in bare `List` cards with per-row `"Open"` buttons.
6. **Space with system.** Use parent `gap` instead of per-child margins, cap reading copy at `65ch`, set `tabular-nums` on numeric columns and counts, and keep touch targets at least `44x44px` on touch screens.
7. **Every state is designed.** Handle default, hover, focus, pressed, disabled, loading, empty, and error states. Errors always carry three signals: border color, icon, and text.

## Reference guides

Load only the file your current task needs:

| Topic                                 | File                                                                                     | Read when                                                              |
| ------------------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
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
