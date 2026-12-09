# Native and Mobile Navigation (Floating Tab Bar and Switcher)

**Status: planned.** `MobileTabBar` and the `--glass-*` tokens are absent from the code. Never import them or write their classes.
Until they ship, phone navigation is the shell header in `apps/web/src/app.ts`.
How to build them is in [mobile tab bar build](./mobile-tab-bar-build.md).

This page is the design of the floating bottom tab bar and switcher, for mobile web (`< 64rem`) and native iOS or Android (`@effect/ui-native`).

Desktop viewports (`>= 64rem`) keep the persistent left `Sidebar` shell documented in [layout-and-shell.md](./layout-and-shell.md).
Once built, navigation below `64rem` and on native screens moves to a floating bottom capsule (`MobileTabBar`) with an anchored switcher popover.

## Visual anatomy

```text
State A: Collapsed floating dock (pinned above bottom safe area)

  ┌──────────────────────────────────────┐    ┌────────┐
  │  ╭──────╮                            │    │        │
  │  │  📥  │     🎯       ★        ↕    │    │   ✎    │
  │  ╰──────╯                            │    │        │
  └──────────────────────────────────────┘    └────────┘
     Pinned 1   Pinned 2  Pinned 3  Switch     Quick CTA
     (active)                                  (detached)

State B: Expanded switcher popover (anchored above left capsule)

  ┌────────────────────────────────────┐
  │  Workspace Name ↕        ⚙     ✎   │  <- Workspace switcher + compact utilities
  ├────────────────────────────────────┤
  │  ╭──────────────────────────────╮  │
  │  │  📥  Inbox                3  │  │  <- Active destination pill
  │  ╰──────────────────────────────╯  │
  │     📝  Notes                      │
  │     ⭐  Favorites                  │
  │     📁  Spaces                     │
  │     👥  Team                       │
  │     ⚙   Settings                   │
  │     🔍  Search                     │
  └────────────────────────────────────┘      ┌────────┐
                                              │   ✎    │  <- Detached quick action
                                              └────────┘     stays pinned bottom-right
```

### Geometry and touch rules

- **Bottom safe-area clearance**: pin the dock `12px` above `env(safe-area-inset-bottom)` on mobile web and `SafeArea.insets.bottom + 12` on native. Give scrollable screen content matching bottom padding (`pb-24` on web, `safeAreaBottom + 88` on native) so the final row clears the dock.
- **Primary tab capsule**: use `56px` height (`h-14`), `radius.pill` (`9999px`), and `4px` inner padding. Hold 3 pinned primary tabs plus 1 switcher trigger (`ChevronsUpDown`).
- **Detached quick-action circle**: use `56x56px` (`size-14`, `radius.pill`), separated by `12px` (`gap-3`) on the trailing edge. Hold one contextual quick action, for example New Note or Compose. Keep it pinned bottom-right while the switcher popover is open.
- **Touch targets**: keep every icon button in the collapsed pill at least `48x44px` (`>= 44x44px`). Keep every destination row in the expanded switcher at least `44px` tall (`min-h-11`).
- **Active pill highlight**: signal selection with a translucent pill fill (`--glass-active`) and crisp foreground (`--fg`). Keep `font-weight` constant between idle and active states so text never shifts.
- **Expanded popover sizing**: set `width: min(304px, calc(100vw - 92px))` anchored bottom-left so it clears the `56px` trailing action button. Cap height at `min(70dvh, 460px)` with vertical scrolling when destinations exceed 8 rows.

## Clutch workspace mapping

| Slot or region           | Default Clutch workspace mapping                                          | Notes                                                      |
| ------------------------ | ------------------------------------------------------------------------- | ---------------------------------------------------------- |
| **Pinned tab 1**         | Primary workspace feed (for example Inbox or Home)                        | Supports optional unread count badge or status dot         |
| **Pinned tab 2**         | Primary work surface (for example Notes or Issues)                        | Mirrors the most-visited desktop sidebar item              |
| **Pinned tab 3**         | Secondary frequent view (for example Favorites or Activity)               | Customizable per product built on Clutch                   |
| **4th slot (`↕`)**       | **Navigation Switcher** (`ChevronsUpDown`)                                | Expands the anchored destination popover                   |
| **Detached action CTA**  | **Contextual Compose or Quick Create** (`SquarePen`)                      | Keeps creation one thumb tap away on every screen          |
| **Popover header left**  | **Workspace Switcher** (`<Workspace> ↕`)                                  | Switches active org, project, or space                     |
| **Popover header right** | **Display or Filter** (`SlidersHorizontal`) and **Compose** (`SquarePen`) | Optional compact header utilities                          |
| **Popover list**         | Full destination list (`Spaces`, `Team`, `Settings`, `Search`, `Gallery`) | Single source of truth shared with desktop `Sidebar` items |

## Motion, layering, and accessibility

- **Compositor-only motion**: animate popover open and close strictly with `transform` (`translateY(8px) scale(0.96)` to `translateY(0) scale(1)`) and `opacity`. Use `--ease-out` (`180ms` enter, `120ms` exit) and disable scale or slide under `prefers-reduced-motion: reduce`.
- **Layering order**: stack `Screen content`, then `MobileTabBar` (planned), then `Sheet`, `Drawer`, and `Dialog`. Modals and detail sheets cover the dock cleanly. Pushing a deep detail route on native `Stack` hides the dock until back at root level.
- **Accessibility**:
  - Give every icon-only tab and quick-action button an explicit accessible name (`aria-label` or `accessibilityLabel`).
  - Mark the active pinned tab with `aria-current="page"` on web and `accessibilityState={{ selected: true }}` on native.
  - Expose `aria-expanded` and `aria-haspopup="menu"` on the switcher trigger, and restore focus when dismissed through `Escape` or a scrim click.
