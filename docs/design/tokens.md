# Tokens, Surfaces, Typography, and Motion

One file owns every visual value: [theme.css](../../packages/design-system/ui/theme.css).
After editing `theme.css`, regenerate StyleX and native tokens with `mise exec -- bun run tokens`.
Components reference semantic roles (`bg-surface`, `text-fg-muted`, `color.surface`), never raw hex values, raw pixel sizes, or `dark:` classes.

## Background decision tree

```text
What layer is this element?
 ├── Page canvas or persistent sidebar rail -> bg-bg (color.bg)
 ├── Standard card, form panel, or list surface -> bg-surface (color.surface)
 ├── Raised surface: popover, dialog, menu, active pill -> bg-surface-raised (color.surfaceRaised)
 ├── Input fill or pressed state -> bg-press (color.press)
 ├── Hovered row or hovered secondary surface -> bg-hover (color.hover)
 └── Modal backdrop -> bg-scrim (color.scrim)
```

Keep surface hierarchy monotonic from darkest (`--bg`) to lightest raised surface (`--surface-raised`).
Use `border-line` (`1px` solid hairline) for structural separation, and `border-line-strong` only for active focus or selection emphasis.

## Text color decision tree

```text
What is the text doing?
 ├── Primary heading, body copy, or interactive label -> text-fg (color.fg)
 ├── Secondary description, timestamp, or helper note -> text-fg-muted (color.fgMuted)
 ├── Uppercase sidebar or section group label -> text-group-label (color.groupLabel)
 ├── Text link or active accent label on dark surface -> text-accent-text (color.accentText)
 ├── Label inside a filled primary button or badge -> text-on-accent (color.onAccent)
 ├── Validation error or downward metric -> text-error-fg (color.errorFg)
 ├── Confirmation or upward metric -> text-success-fg (color.successFg)
 └── Caution notice -> text-warning-fg (color.warningFg)
```

Never place `--accent` directly as small body text on `--bg`.
Its contrast ratio is `4.24:1`, which fails WCAG AA for small text.
Use `--accent-text` (`5.63:1`) for accent text and links on dark surfaces.

## Elevation and shadow rules

- Cards and grouped workspace panels use `shadow-card` (`--elevation-card`), which pairs a subtle drop shadow with a crisp `1px` top inset highlight.
- Popovers, menus, and dialogs use `shadow-raised` (`--elevation-raised`) on `bg-surface-raised` with `border-line`.
- Focus states use `shadow-focus` or `2px` solid `--focus` outline with `2px` offset. Never ship `outline: none` without a replacement focus indicator.
- Disabled controls use muted color tokens or explicit disabled styles, never ad-hoc `opacity-40` classes in feature code.

## Typography scale

Fonts are **Inter** (`--font-sans`) for UI and **Geist Mono** (`--font-mono`) for code, IDs, and keyboard shortcuts.
Prefer the typed [Typography](../../packages/design-system/ui/web/typography.ts) components (`H1`, `H2`, `H3`, `H4`, `P`, `Lead`, `Small`, `Muted`, `InlineCode`) over ad-hoc heading classes.

| Role           | Tailwind class      | Size and leading | Tracking                              | Use for                               |
| -------------- | ------------------- | ---------------- | ------------------------------------- | ------------------------------------- |
| Screen heading | `text-heading`      | `28px` / `1.21`  | Tight (`-0.025em`)                    | One `h1` per screen                   |
| Section title  | `text-title`        | `20px` / `1.4`   | Tight (`-0.015em`)                    | Panel or section `h2`                 |
| Body           | `text-body`         | `16px` / `1.5`   | Normal                                | Long-form copy and mobile input floor |
| Control label  | `text-label`        | `15px` / `1.47`  | Normal                                | Field labels, buttons, secondary copy |
| Caption        | `text-caption`      | `13px` / `1.38`  | Normal                                | Counts, timestamps, metadata          |
| Sidebar group  | `SidebarGroupLabel` | `12px` / `16px`  | Loosened (`--tracking-sidebar-label`) | Uppercase navigation group labels     |

Typography floors:

- Never set visible UI text smaller than `12px`.
- Cap body paragraphs at `65ch` (`max-w-xl` or `max-w-lg`) so lines stay scannable.
- Set `tabular-nums` on every counter, price, metric, and numeric table column.
- Use `…` instead of three periods (`...`).
- Never underline text that is not a link.
- Use sentence case for all UI copy, labels, and headings.

## Spacing, radii, and motion

- Spacing uses the `4px` base unit (`--spacing: 0.25rem`). Space siblings with parent `gap`, never child `margin-bottom`.
- Nested radii follow `inner radius = outer radius - padding`. Controls inside `rounded-surface` (`12px`) cards use `rounded-control` (`8px`) or the component's `6.4px` radius.
- Motion durations come strictly from `--speed-*` tokens (`stylelint` caps durations at `350ms`, except `--speed-drawer` at `500ms`):
  - `--speed-quick` (`120ms`): hovers, presses, toggles, focus transitions.
  - `--speed-fade-out` (`150ms`): dismissing banners, popovers, or deleted rows.
  - `--speed-regular` (`200ms`): sidebar collapse, tab switches, dialog entrance.
  - `--speed-slow` (`300ms`): toasts, chart tooltip glide.
- Never write `transition-all`. Name only compositor properties (`transform`, `opacity`) plus short color changes (`background-color`, `border-color`, `color`).
- Reduced motion zeroes all `--speed-*` tokens automatically in `theme.css`.
